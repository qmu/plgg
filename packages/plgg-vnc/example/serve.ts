/**
 * The example's server: one page, its script, and the bridge.
 *
 *   npm run example                           # a built-in demo screen
 *   VNC_TARGETS=10.0.0.5:5900 npm run example # your own servers
 *
 * It listens on this computer only. A real app puts the same
 * `attachVncBridge` behind its own login and HTTPS.
 */
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import {
  allowTargets,
  attachVncBridge,
} from "plgg-vnc/node";
import { startFakeVnc } from "../src/testkit/fakeVncServer.ts";

const here = import.meta.dirname;
const port = Number(process.env["PORT"] ?? 51830);
const listed = (process.env["VNC_TARGETS"] ?? "")
  .split(",")
  .filter((target) => target !== "");

const files = new Map([
  ["/", ["index.html", "text/html"]],
  [
    "/main.js",
    ["dist/main.js", "text/javascript"],
  ],
]);

const server = createServer(
  async (request, response) => {
    const found = files.get(
      (request.url ?? "/").replace(/\?.*$/, ""),
    );
    if (found === undefined) {
      response.writeHead(404).end();
      return;
    }
    const [file = "", type = ""] = found;
    response
      .writeHead(200, {
        "content-type": `${type}; charset=utf-8`,
      })
      .end(await readFile(join(here, file)));
  },
);

const demo =
  listed.length === 0
    ? [
        `127.0.0.1:${(await startFakeVnc({ password: "demo" })).port}`,
      ]
    : [];
const targets = [...listed, ...demo];

attachVncBridge(server, {
  resolve: allowTargets(targets),
});
server.listen(port, "127.0.0.1", () => {
  console.log(
    `http://localhost:${port}/?target=${encodeURIComponent(targets[0] ?? "")}`,
  );
  if (demo.length > 0) {
    console.log("demo screen, password: demo");
  }
});
