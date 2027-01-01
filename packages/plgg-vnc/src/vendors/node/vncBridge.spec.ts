import {
  type Server as HttpServer,
  IncomingMessage,
  createServer,
  request as httpRequest,
} from "node:http";
import {
  type Server,
  Socket,
  createServer as createTcp,
} from "node:net";
import { isNone } from "plgg";
import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import {
  type BridgeOptions,
  allowTargets,
  attachVncBridge,
  parseTarget,
} from "plgg-vnc/vendors/node/vncBridge";
import {
  acceptKey,
  encodeFrame,
} from "plgg-vnc/vendors/node/webSocket";

const portOf = (
  server: Server | HttpServer,
): number => {
  const address = server.address();
  return address !== null &&
    typeof address === "object"
    ? address.port
    : 0;
};
const listen = (
  server: Server | HttpServer,
): Promise<number> =>
  new Promise((done) =>
    server.listen(0, "127.0.0.1", () =>
      done(portOf(server)),
    ),
  );

/** A bridge in front of a TCP server that echoes. */
const setUp = async (
  options: (
    target: string,
  ) => Partial<BridgeOptions> = () => ({}),
) => {
  const sockets = new Set<Socket>();
  const tcp = createTcp((socket) => {
    sockets.add(socket);
    socket.on("error", () => undefined);
    socket.on("close", () =>
      sockets.delete(socket),
    );
    socket.pipe(socket);
  });
  const target = `127.0.0.1:${await listen(tcp)}`;
  const http = createServer();
  const detach = attachVncBridge(http, {
    resolve: allowTargets([target]),
    ...options(target),
  });
  const port = await listen(http);
  return {
    target,
    port,
    sockets,
    url: `ws://127.0.0.1:${port}/vnc?target=${target}`,
    stopTcp: () =>
      new Promise<void>((done) => {
        tcp.close(() => done());
        sockets.forEach((s) => s.destroy());
      }),
    close: () => {
      detach();
      sockets.forEach((s) => s.destroy());
      tcp.close();
      http.close();
      http.closeAllConnections();
    },
  };
};

/** Opens, sends, and collects until `count` bytes came back
 * or the socket closed. */
const exchange = (
  url: string,
  payloads: ReadonlyArray<
    Uint8Array<ArrayBuffer>
  >,
  count: number,
  protocols: ReadonlyArray<string> = [],
): Promise<
  Readonly<{
    data: Buffer;
    code: number;
    protocol: string;
  }>
> =>
  new Promise((done) => {
    const parts: Array<Buffer> = [];
    const ws = new WebSocket(url, [...protocols]);
    ws.binaryType = "arraybuffer";
    ws.addEventListener("open", () =>
      payloads.forEach((p) => ws.send(p)),
    );
    ws.addEventListener("message", (event) => {
      const data: unknown = event.data;
      if (data instanceof ArrayBuffer) {
        parts.push(Buffer.from(data));
      }
      if (
        parts.reduce((n, p) => n + p.length, 0) >=
        count
      ) {
        ws.close();
      }
    });
    ws.addEventListener("close", (event) =>
      done({
        data: Buffer.concat(parts),
        code: event.code,
        protocol: ws.protocol,
      }),
    );
  });

/** The status line an upgrade is answered with. */
const upgradeStatus = (
  port: number,
  path: string,
  headers: Readonly<Record<string, string>>,
  method = "GET",
): Promise<number> =>
  new Promise((done) => {
    const sent = httpRequest({
      host: "127.0.0.1",
      port,
      path,
      method,
      headers: {
        connection: "Upgrade",
        upgrade: "websocket",
        "sec-websocket-version": "13",
        "sec-websocket-key":
          "dGhlIHNhbXBsZSBub25jZQ==",
        ...headers,
      },
    });
    sent.on("upgrade", (response, socket) => {
      socket.destroy();
      done(response.statusCode ?? 0);
    });
    sent.on("response", (response) => {
      response.resume();
      done(response.statusCode ?? 0);
    });
    sent.on("error", () => done(0));
    sent.end();
  });

test("reads targets, and only targets", () => {
  const read = (value: string) => {
    const t = parseTarget(value);
    return isNone(t)
      ? "none"
      : `${t.content.host} ${t.content.port}`;
  };
  return all([
    check(
      read("Desk.local"),
      toBe("desk.local 5900"),
    ),
    check(
      read("10.0.0.5:5901"),
      toBe("10.0.0.5 5901"),
    ),
    check(read("[::1]:5900"), toBe("::1 5900")),
    ...[
      "",
      "a:0",
      "a:70000",
      "a b",
      "a/b",
      "user@a",
      "::1",
    ].map((bad) =>
      check(read(bad), toBe("none")),
    ),
  ]);
});

test("allows a listed target only", () => {
  const asks = (query: string) => {
    const request = new IncomingMessage(
      new Socket(),
    );
    request.url = `/vnc${query}`;
    return !isNone(
      allowTargets(["a:5901", "b", "not ok"])(
        request,
      ),
    );
  };
  return check(
    [
      asks("?target=a:5901"),
      asks("?target=B:5900"),
      asks("?target=a:5902"),
      asks("?target=not%20ok"),
      asks(""),
    ],
    toEqual([true, true, false, false, false]),
  );
});

test("the handshake answer is RFC 6455's example", () =>
  check(
    acceptKey("dGhlIHNhbXBsZSBub25jZQ=="),
    toBe("s3pPLMBiTxaQ9kYGzzhZRbK+xOo="),
  ));

test("frames carry their length in the shortest form", () =>
  check(
    [5, 200, 70000].map((size) =>
      encodeFrame(2, new Uint8Array(size))
        .subarray(0, size < 126 ? 2 : 4)
        .toString("hex"),
    ),
    toEqual(["8205", "827e00c8", "827f0000"]),
  ));

test("tunnels bytes both ways, small and large", async () => {
  const bridge = await setUp();
  const large = Uint8Array.from(
    { length: 900_000 },
    (_, i) => (i * 31) & 255,
  );
  const payloads = [
    Uint8Array.from([1, 2, 3]),
    large.slice(0, 300),
    large,
    large,
    large,
  ];
  const want = Buffer.concat(payloads);
  const got = await exchange(
    bridge.url,
    payloads,
    want.length,
    ["binary"],
  );
  bridge.close();
  return all([
    check(got.data.equals(want), toBe(true)),
    check(got.protocol, toBe("binary")),
  ]);
});

test("explains a refused, a dead and a lost target", async () => {
  const bridge = await setUp();
  const refused = await exchange(
    `ws://127.0.0.1:${bridge.port}/vnc?target=10.9.9.9`,
    [],
    1,
  );
  const lost = exchange(
    bridge.url,
    [Uint8Array.from([1])],
    99,
  );
  while (bridge.sockets.size === 0) {
    await new Promise((r) => setTimeout(r, 5));
  }
  bridge.sockets.forEach((s) => s.destroy());
  const lostCode = (await lost).code;
  await bridge.stopTcp();
  const dead = await exchange(bridge.url, [], 1);
  bridge.close();
  return check(
    [refused.code, lostCode, dead.code],
    toEqual([4403, 4500, 4502]),
  );
});

test("closing the browser side ends the VNC side", async () => {
  const bridge = await setUp();
  await exchange(
    bridge.url,
    [Uint8Array.from([1])],
    1,
  );
  for (
    let i = 0;
    i < 100 && bridge.sockets.size > 0;
    i++
  ) {
    await new Promise((r) => setTimeout(r, 10));
  }
  const left = bridge.sockets.size;
  bridge.close();
  return check(left, toBe(0));
});

test("turns away foreign pages and what is not a WebSocket", async () => {
  const bridge = await setUp();
  const failing = await setUp(() => ({
    resolve: () =>
      Promise.reject(new Error("no database")),
  }));
  const ask = (
    headers: Readonly<Record<string, string>>,
    path = `/vnc?target=${bridge.target}`,
    method = "GET",
  ) =>
    upgradeStatus(
      bridge.port,
      path,
      headers,
      method,
    );
  const got = [
    await ask({}),
    await ask({
      origin: `http://127.0.0.1:${bridge.port}`,
    }),
    await ask({ origin: "https://evil.example" }),
    await ask({ origin: "null" }),
    await ask({ "sec-websocket-version": "8" }),
    await ask({ "sec-websocket-key": "short" }),
    await ask({}, "/elsewhere"),
    await ask({}, "http://[bad"),
    await upgradeStatus(failing.port, "/vnc", {}),
  ];
  bridge.close();
  failing.close();
  return check(
    got,
    toEqual([
      101, 101, 403, 403, 400, 400, 404, 404, 500,
    ]),
  );
});

test("leaves other upgrades to the app, and can be detached", async () => {
  const http = createServer();
  const detach = attachVncBridge(http, {
    resolve: () => parseTarget("127.0.0.1:1"),
  });
  http.on("upgrade", (request, socket) => {
    if (request.url !== "/vnc") {
      socket.end(
        "HTTP/1.1 418 Mine\r\nContent-Length: 0\r\n\r\n",
      );
    }
  });
  const port = await listen(http);
  const got = [
    await upgradeStatus(port, "/live", {}),
    await upgradeStatus(port, "/vnc", {}),
  ];
  detach();
  const left = http.listenerCount("upgrade");
  http.close();
  http.closeAllConnections();
  return all([
    check(got, toEqual([418, 101])),
    check(left, toBe(1)),
  ]);
});

test("closes on frames a browser would never send", async () => {
  const bridge = await setUp();
  const closeCodeOf = (
    frame: ReadonlyArray<number>,
  ): Promise<number> =>
    new Promise((done) => {
      const sent = httpRequest({
        host: "127.0.0.1",
        port: bridge.port,
        path: `/vnc?target=${bridge.target}`,
        headers: {
          connection: "Upgrade",
          upgrade: "websocket",
          "sec-websocket-version": "13",
          "sec-websocket-key":
            "dGhlIHNhbXBsZSBub25jZQ==",
        },
      });
      sent.on("upgrade", (_, socket, head) => {
        let got = head;
        const look = () => {
          const at = got.indexOf(0x88);
          if (at >= 0 && got.length >= at + 4) {
            done(got.readUInt16BE(at + 2));
            socket.destroy();
          }
        };
        socket.on("error", () => undefined);
        socket.on("data", (d: Buffer) => {
          got = Buffer.concat([got, d]);
          look();
        });
        socket.write(Uint8Array.from(frame));
        look();
      });
      sent.end();
    });
  const codes = [
    // unmasked; a reserved bit; text; too large; a close
    await closeCodeOf([0x82, 1, 65]),
    await closeCodeOf([0xc2, 0x80, 0, 0, 0, 0]),
    await closeCodeOf([0x81, 0x80, 0, 0, 0, 0]),
    await closeCodeOf([
      0x82, 0xff, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0,
      0,
    ]),
    await closeCodeOf([0x88, 0x80, 0, 0, 0, 0]),
  ];
  bridge.close();
  return check(
    codes,
    toEqual([1002, 1002, 1003, 1009, 1000]),
  );
});
