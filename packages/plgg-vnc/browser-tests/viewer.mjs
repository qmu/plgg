/**
 * The viewer in a real Chromium, against a real RFB server
 * through the real bridge: what the specs cannot see — the
 * canvas, DOM input, focus, and the way back after an end.
 *
 *   npm run test:browser [-- <directory for screenshots>]
 *
 * Needs Chromium (`CHROMIUM`, default `chromium`); talks to
 * it over its debugging socket, so nothing is installed.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  allowTargets,
  attachVncBridge,
} from "../dist/nodeEntry.js";
import { startFakeVnc } from "../src/testkit/fakeVncServer.ts";

const shots = process.argv[2];
const example = join(
  import.meta.dirname,
  "../example",
);
const pause = (ms) =>
  new Promise((done) => setTimeout(done, ms));
const until = async (what, probe) => {
  for (let i = 0; i < 200; i++) {
    if (await probe()) return;
    await pause(25);
  }
  assert.fail(`timed out: ${what}`);
};

let vnc = await startFakeVnc({
  password: "demo",
});
const withUser = await startFakeVnc({
  username: "ana",
  password: "secret",
});
const target = `127.0.0.1:${vnc.port}`;
const userTarget = `127.0.0.1:${withUser.port}`;
const http = createServer(
  async (request, response) => {
    const script = request.url === "/main.js";
    response
      .writeHead(200, {
        "content-type": script
          ? "text/javascript"
          : "text/html; charset=utf-8",
      })
      .end(
        await readFile(
          join(
            example,
            script
              ? "dist/main.js"
              : "index.html",
          ),
        ),
      );
  },
);
attachVncBridge(http, {
  resolve: allowTargets([target, userTarget]),
});
await new Promise((done) =>
  http.listen(0, "127.0.0.1", done),
);

const profile = await mkdtemp(
  join(tmpdir(), "plgg-vnc-"),
);
const chromium = spawn(
  process.env.CHROMIUM ?? "chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--window-size=900,900",
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", "pipe"] },
);

try {
  const endpoint = await new Promise(
    (done, failed) => {
      let said = "";
      chromium.on("error", failed);
      chromium.on("exit", () =>
        failed(new Error(said)),
      );
      chromium.stderr.on("data", (d) => {
        said += d;
        const found =
          /DevTools listening on (ws:\S+)/.exec(
            said,
          );
        if (found) done(found[1]);
      });
    },
  );
  const pages = await (
    await fetch(
      `http://${new URL(endpoint).host}/json`,
    )
  ).json();
  const cdp = new WebSocket(
    pages.find((p) => p.type === "page")
      .webSocketDebuggerUrl,
  );
  await new Promise((done) =>
    cdp.addEventListener("open", done),
  );
  const waiting = new Map();
  const errors = [];
  cdp.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (
      message.method === "Runtime.exceptionThrown"
    ) {
      errors.push(
        message.params.exceptionDetails.exception
          ?.description,
      );
    }
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  });
  let id = 0;
  const call = (method, params = {}) =>
    new Promise((done, failed) => {
      waiting.set(++id, (m) =>
        m.error
          ? failed(new Error(m.error.message))
          : done(m.result),
      );
      cdp.send(
        JSON.stringify({ id, method, params }),
      );
    });
  const run = async (expression) => {
    const answer = await call(
      "Runtime.evaluate",
      {
        expression,
        returnByValue: true,
        awaitPromise: true,
      },
    );
    assert.equal(
      answer.exceptionDetails,
      undefined,
      `failed in the page: ${expression}`,
    );
    return answer.result.value;
  };
  const shows = (text) =>
    until(`"${text}" on the page`, () =>
      run(
        `document.body.innerText.includes(${JSON.stringify(text)})`,
      ),
    );
  // as a person would: once the button is there and enabled
  const press = (label) =>
    until(`"${label}" to be pressable`, () =>
      run(
        `(() => { const b = [...document.querySelectorAll("button")].find((b) => b.textContent === ${JSON.stringify(label)} && !b.disabled); b?.click(); return b !== undefined; })()`,
      ),
    );
  const fill = async (name, value) => {
    await run(
      `(() => { const f = document.querySelector('[name="vnc-${name}"]'); f.focus(); f.select(); })()`,
    );
    await call("Input.insertText", {
      text: value,
    });
  };
  const key = async (key, code, text) => {
    await call("Input.dispatchKeyEvent", {
      type: "keyDown",
      key,
      code,
      ...(text ? { text } : {}),
    });
    await call("Input.dispatchKeyEvent", {
      type: "keyUp",
      key,
      code,
    });
  };
  const shoot = async (name) => {
    if (!shots) return;
    await pause(150);
    const { data } = await call(
      "Page.captureScreenshot",
    );
    await writeFile(
      join(shots, `${name}.png`),
      Buffer.from(data, "base64"),
    );
  };
  // the canvas's own pixel, in remote coordinates
  const pixel = (x, y) =>
    run(
      `[...document.querySelector("canvas").getContext("2d").getImageData(${x}, ${y}, 1, 1).data].join()`,
    );
  const canvasPoint = async (x, y) => {
    const box = await run(
      `(() => { const r = document.querySelector("canvas").getBoundingClientRect(); return { x: r.x, y: r.y, scale: r.width / document.querySelector("canvas").width }; })()`,
    );
    return {
      x: box.x + (x + 0.5) * box.scale,
      y: box.y + (y + 0.5) * box.scale,
      scale: box.scale,
    };
  };
  const logged = (line) =>
    until(`the server to log "${line}"`, () =>
      vnc.log.includes(line),
    );
  const mouse = (type, at, more = {}) =>
    call("Input.dispatchMouseEvent", {
      type,
      x: at.x,
      y: at.y,
      ...more,
    });
  const click = async (x, y, button = "left") => {
    const at = await canvasPoint(x, y);
    const buttons = button === "left" ? 1 : 2;
    await mouse("mousePressed", at, {
      button,
      buttons,
      clickCount: 1,
    });
    await mouse("mouseReleased", at, {
      button,
      buttons: 0,
      clickCount: 1,
    });
  };
  const step = (name) =>
    console.log(`ok  ${name}`);

  await call("Runtime.enable");
  await call("Page.enable");
  await call("Page.navigate", {
    url: `http://127.0.0.1:${http.address().port}/?target=${target}`,
  });
  await shows("VNC server");
  await shoot("1-form");

  await press("Connect");
  await shows("needs a password");
  step("a missing password is asked for");

  await fill("password", "wrong");
  await press("Connect again");
  await shows("refused the login");
  await shoot("2-refused");
  step("a wrong password is reported");

  await fill("password", "demo");
  await press("Connect again");
  await shows("Connected: plgg-vnc demo");
  await until(
    "the remote screen",
    async () =>
      (await pixel(5, 35)) === "24,50,78,255",
  );
  step("the remote screen is shown");

  await click(200, 250);
  await logged("button 1 at 200,250");
  await until(
    "the click to be drawn",
    async () =>
      (await pixel(200, 250)) === "230,80,80,255",
  );
  await click(300, 250, "right");
  await logged("button 4 at 300,250");
  step("clicks arrive and the update is shown");

  const wheelAt = await canvasPoint(100, 300);
  await mouse("mouseWheel", wheelAt, {
    deltaX: 0,
    deltaY: 100,
  });
  await logged("button 16 at 100,300");
  await until(
    "the scroll to be drawn",
    async () =>
      (await pixel(624, 195)) ===
      "240,180,60,255",
  );
  step("scrolling arrives");

  for (const c of "hello") {
    await key(c, `Key${c.toUpperCase()}`, c);
  }
  await key("Tab", "Tab");
  await logged("key 111 up");
  await logged("key 65289 down");
  step("typing arrives, Tab included");

  await fill("text", " vnc");
  await press("Type it");
  await logged("key 118 down");
  await fill("text", "copied here");
  await press("Copy to remote clipboard");
  await logged("clipboard copied here");
  vnc.copyText("copied there");
  await until(
    "the remote clipboard",
    async () =>
      (await run(
        `document.querySelector('[name="vnc-text"]').value`,
      )) === "copied there",
  );
  await press("Ctrl+Alt+Del");
  await logged("key 65535 down");
  step("text, clipboard and Ctrl+Alt+Del arrive");
  await shoot("3-connected");

  await call(
    "Emulation.setDeviceMetricsOverride",
    {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: false,
    },
  );
  const narrow = await canvasPoint(0, 0);
  assert.ok(
    narrow.scale < 0.7,
    "the screen is fitted to a narrow page",
  );
  await click(500, 320);
  await until(
    "a click on the scaled screen",
    () =>
      vnc.log.some((l) =>
        /^button 1 at (499|500|501),(319|320|321)$/.test(
          l,
        ),
      ),
  );
  await shoot("4-narrow");
  await call(
    "Emulation.clearDeviceMetricsOverride",
  );
  step("a scaled screen is clicked in place");

  const closedBefore = vnc.log.filter(
    (l) => l === "closed",
  ).length;
  await press("Disconnect");
  await shows("You disconnected.");
  await until(
    "the server to see the end",
    () =>
      vnc.log.filter((l) => l === "closed")
        .length > closedBefore,
  );
  assert.equal(
    await run(
      `document.querySelector("canvas") === null`,
    ),
    true,
  );
  step("the user can disconnect");

  await press("Connect again");
  await shows("Connected: plgg-vnc demo");
  vnc.drop();
  await shows("The connection was lost.");
  await shoot("5-lost");
  step("a lost connection is shown");

  const port = vnc.port;
  await vnc.close();
  await press("Connect again");
  await shows("could not be reached");
  step("an unreachable server is shown");

  vnc = await startFakeVnc(
    { password: "demo" },
    port,
  );
  await press("Connect again");
  await shows("Connected: plgg-vnc demo");
  await click(60, 200);
  await logged("button 1 at 60,200");
  await press("Disconnect");
  await shows("You disconnected.");
  step("and connected to again once it is back");

  await fill("target", userTarget);
  await fill("username", "ana");
  await fill("password", "secret");
  await press("Connect again");
  await shows("Connected: plgg-vnc demo");
  step("a user name and password work");

  await press("Disconnect");
  await shows("You disconnected.");
  await fill("target", "10.1.2.3:5900");
  await press("Connect again");
  await shows("could not be reached");
  step("a server that is not allowed is refused");

  assert.deepEqual(errors, []);
  console.log("all passed");
} finally {
  const gone = new Promise((done) =>
    chromium.once("exit", done),
  );
  chromium.kill();
  await gone;
  await vnc.close();
  await withUser.close();
  http.closeAllConnections();
  http.close();
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 5,
  });
}
