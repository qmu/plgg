import {
  type IncomingMessage,
  type Server as HttpServer,
} from "node:http";
import { type Server as HttpsServer } from "node:https";
import { connect } from "node:net";
import { type Duplex } from "node:stream";
import {
  type Option,
  type SoftStr,
  isNone,
  none,
  some,
} from "plgg";
import { closeCode } from "plgg-vnc/closeCode";
import {
  acceptKey,
  openByteSocket,
} from "plgg-vnc/vendors/node/webSocket";

/** A VNC server as the bridge dials it. */
export type VncTarget = Readonly<{
  host: SoftStr;
  port: number;
}>;

/** Decides where a request may connect to. `none` refuses. */
export type ResolveTarget = (
  request: IncomingMessage,
) =>
  Option<VncTarget> | Promise<Option<VncTarget>>;

export type BridgeOptions = Readonly<{
  /** The path the bridge answers on; `/vnc` unless set. */
  path?: SoftStr;
  /**
   * The app's gate. The bridge reaches into the network the
   * server stands in, so there is no default: check the
   * user's session here, and the target.
   */
  resolve: ResolveTarget;
  /** Whether a page from `origin` may connect. Unless set,
   * only pages of the same host as the bridge. */
  allowOrigin?: (
    origin: SoftStr,
    request: IncomingMessage,
  ) => boolean;
  connectTimeoutMs?: number;
}>;

/** Reads `host`, `host:port`, or `[ipv6]:port`; the port is
 * 5900 unless given. */
export const parseTarget = (
  value: SoftStr,
): Option<VncTarget> => {
  const found =
    /^(?:\[([0-9a-f:.]+)\]|([^\s:/?#@[\]]+))(?::(\d{1,5}))?$/i.exec(
      value.trim(),
    );
  const host = found?.[1] ?? found?.[2];
  const port = Number(found?.[3] ?? 5900);
  return host !== undefined &&
    port > 0 &&
    port < 65536
    ? some({ host: host.toLowerCase(), port })
    : none();
};

/** The request line is the client's to write: what is not a
 * URL counts as the root, rather than throwing in a listener. */
const requestUrl = (
  request: IncomingMessage,
): URL => {
  const asked = (request.url ?? "/").replace(
    /^\/+/,
    "/",
  );
  return new URL(
    URL.canParse(asked, "http://bridge")
      ? asked
      : "/",
    "http://bridge",
  );
};

/**
 * The usual gate: the `target` query parameter, if it is one
 * of the listed servers. An entry that is not a target is
 * ignored, and so allows nothing.
 */
export const allowTargets = (
  targets: ReadonlyArray<SoftStr>,
): ((
  request: IncomingMessage,
) => Option<VncTarget>) => {
  const allowed = targets
    .map(parseTarget)
    .flatMap((t) =>
      isNone(t) ? [] : [t.content],
    );
  return (request) => {
    const asked = parseTarget(
      requestUrl(request).searchParams.get(
        "target",
      ) ?? "",
    );
    return !isNone(asked) &&
      allowed.some(
        (t) =>
          t.host === asked.content.host &&
          t.port === asked.content.port,
      )
      ? asked
      : none();
  };
};

const sameHost = (
  origin: SoftStr,
  request: IncomingMessage,
): boolean =>
  URL.canParse(origin) &&
  new URL(origin).host ===
    request.headers.host?.toLowerCase();

const refuse = (
  stream: Duplex,
  status: SoftStr,
): void => {
  stream.end(
    `HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
  );
};

/** The VNC side and the browser side of one connection, each
 * held back while the other cannot keep up. */
const tunnel = (
  stream: Duplex,
  head: Buffer,
  found: Option<VncTarget>,
  timeoutMs: number,
): void => {
  if (isNone(found)) {
    openByteSocket(stream, head, {
      data: () => undefined,
      drain: () => undefined,
      close: () => undefined,
    }).close(
      closeCode.refused,
      "this target is not allowed",
    );
    return;
  }
  let established = false;
  const server = connect({
    host: found.content.host,
    port: found.content.port,
  });
  const browser = openByteSocket(stream, head, {
    data: (bytes) => {
      if (!server.write(bytes)) browser.pause();
    },
    drain: () => server.resume(),
    close: () => server.destroy(),
  });
  const timer = setTimeout(() => {
    browser.close(
      closeCode.unreachable,
      "the VNC server did not answer",
    );
    server.destroy();
  }, timeoutMs);
  server.setNoDelay(true);
  server.setKeepAlive(true, 30_000);
  server.on("connect", () => {
    established = true;
    clearTimeout(timer);
  });
  server.on("data", (bytes) => {
    // never a string: no encoding is set on this socket
    if (!browser.send(Buffer.from(bytes))) {
      server.pause();
    }
  });
  server.on("drain", () => browser.resume());
  // `close` follows and does the rest; the cause stays here,
  // it would tell a stranger about the network
  server.on("error", () => undefined);
  server.on("close", () => {
    clearTimeout(timer);
    if (established) {
      browser.close(
        closeCode.serverClosed,
        "closed by the VNC server",
      );
    } else {
      browser.close(
        closeCode.unreachable,
        "the VNC server did not accept the connection",
      );
    }
  });
};

/**
 * Adds a WebSocket-to-TCP bridge to an HTTP(S) server: a
 * browser cannot open the TCP connection an ordinary VNC
 * server expects. Returns the function that detaches it;
 * running connections are left to end by themselves.
 */
export const attachVncBridge = (
  server: HttpServer | HttpsServer,
  options: BridgeOptions,
): (() => void) => {
  const path = options.path ?? "/vnc";
  const allowOrigin =
    options.allowOrigin ?? sameHost;

  const accept = async (
    request: IncomingMessage,
    stream: Duplex,
    head: Buffer,
  ): Promise<void> => {
    const key =
      request.headers["sec-websocket-key"];
    const origin = request.headers.origin;
    if (
      request.method !== "GET" ||
      request.headers.upgrade?.toLowerCase() !==
        "websocket" ||
      request.headers["sec-websocket-version"] !==
        "13" ||
      key === undefined ||
      !/^[A-Za-z0-9+/]{22}==$/.test(key)
    ) {
      return refuse(stream, "400 Bad Request");
    }
    // cookies travel with a WebSocket from ANY page, so the
    // page is checked; a program sends no Origin
    if (
      origin !== undefined &&
      !allowOrigin(origin, request)
    ) {
      return refuse(stream, "403 Forbidden");
    }
    const target = await options.resolve(request);
    if (stream.destroyed) return;
    const binary = (
      request.headers["sec-websocket-protocol"] ??
      ""
    )
      .split(",")
      .some((p) => p.trim() === "binary");
    stream.write(
      [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${acceptKey(key)}`,
        ...(binary
          ? ["Sec-WebSocket-Protocol: binary"]
          : []),
        "",
        "",
      ].join("\r\n"),
    );
    tunnel(
      stream,
      head,
      target,
      options.connectTimeoutMs ?? 10_000,
    );
  };

  const upgrade = (
    request: IncomingMessage,
    stream: Duplex,
    head: Buffer,
  ): void => {
    if (requestUrl(request).pathname !== path) {
      // someone else's upgrade, unless there is no one else
      if (server.listenerCount("upgrade") === 1) {
        refuse(stream, "404 Not Found");
      }
      return;
    }
    stream.on("error", () => stream.destroy());
    accept(request, stream, head).catch(() =>
      refuse(stream, "500 Internal Server Error"),
    );
  };
  server.on("upgrade", upgrade);
  return () => {
    server.off("upgrade", upgrade);
  };
};
