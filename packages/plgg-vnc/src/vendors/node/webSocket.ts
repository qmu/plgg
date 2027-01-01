import { createHash } from "node:crypto";
import { type Duplex } from "node:stream";
import { at } from "plgg-vnc/Rfb/model/Bytes";

/*
 * The server half of RFC 6455, as far as a byte tunnel needs
 * it: binary messages are passed on fragment by fragment (RFB
 * is a stream, message borders mean nothing to it), control
 * frames are answered, anything else closes the connection.
 */
const acceptSuffix =
  "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const maxFrame = 1_048_576;
const livenessMs = 30_000;

export const acceptKey = (key: string): string =>
  createHash("sha1")
    .update(key + acceptSuffix)
    .digest("base64");

/** A server frame: final, unmasked. */
export const encodeFrame = (
  opcode: number,
  payload: Uint8Array,
): Buffer => {
  const size = payload.length;
  const head =
    size < 126
      ? Buffer.from([0x80 | opcode, size])
      : size < 65536
        ? Buffer.from([
            0x80 | opcode,
            126,
            size >> 8,
            size & 255,
          ])
        : Buffer.alloc(10);
  if (size >= 65536) {
    head[0] = 0x80 | opcode;
    head[1] = 127;
    head.writeBigUInt64BE(BigInt(size), 2);
  }
  return Buffer.concat([head, payload]);
};

export type ByteSocket = Readonly<{
  /** `false` once the peer reads slower than is written. */
  send: (bytes: Uint8Array) => boolean;
  close: (code: number, reason: string) => void;
  pause: () => void;
  resume: () => void;
}>;

export type SocketHandlers = Readonly<{
  data: (bytes: Buffer) => void;
  drain: () => void;
  close: () => void;
}>;

/** Speaks WebSocket on an upgraded connection. */
export const openByteSocket = (
  stream: Duplex,
  head: Buffer,
  handlers: SocketHandlers,
): ByteSocket => {
  // the parse buffer and the closing state are the seam
  let pending = head;
  let closing = false;
  let gone = false;
  let alive = true;

  const finish = (): void => {
    if (gone) return;
    gone = true;
    clearInterval(liveness);
    handlers.close();
  };
  const close = (
    code: number,
    reason: string,
  ): void => {
    if (closing || gone) return;
    closing = true;
    const text = Buffer.from(reason).subarray(
      0,
      120,
    );
    stream.end(
      encodeFrame(
        8,
        Buffer.concat([
          Buffer.from([code >> 8, code & 255]),
          text,
        ]),
      ),
    );
    // a peer that never answers is not waited for
    setTimeout(
      () => stream.destroy(),
      2000,
    ).unref();
  };
  // a browser that vanished without a word would hold the
  // VNC session open for hours
  const liveness = setInterval(() => {
    // a paused stream cannot show that it is alive
    if (closing || stream.isPaused()) {
      alive = true;
    } else if (!alive) {
      stream.destroy();
    } else {
      alive = false;
      stream.write(
        encodeFrame(9, Buffer.alloc(0)),
      );
    }
  }, livenessMs);
  liveness.unref();

  const parse = (): void => {
    while (!closing && pending.length >= 2) {
      const first = at(pending, 0);
      const second = at(pending, 1);
      const opcode = first & 15;
      const short = second & 127;
      const extra =
        short === 126 ? 2 : short === 127 ? 8 : 0;
      if (
        (first & 0x70) !== 0 ||
        (second & 0x80) === 0
      ) {
        return close(1002, "protocol error");
      }
      if (pending.length < 2 + extra + 4) return;
      const size =
        extra === 2
          ? pending.readUInt16BE(2)
          : extra === 8
            ? Number(pending.readBigUInt64BE(2))
            : short;
      if (size > maxFrame) {
        return close(1009, "frame too large");
      }
      const start = 2 + extra + 4;
      if (pending.length < start + size) return;
      const mask = pending.subarray(
        start - 4,
        start,
      );
      const payload = Buffer.from(
        pending.subarray(start, start + size),
      );
      for (let i = 0; i < size; i++) {
        payload[i] =
          at(payload, i) ^ at(mask, i & 3);
      }
      pending = pending.subarray(start + size);
      if (opcode === 0 || opcode === 2) {
        handlers.data(payload);
      } else if (opcode === 8) {
        return close(1000, "");
      } else if (opcode === 9) {
        stream.write(encodeFrame(10, payload));
      } else if (opcode !== 10) {
        return close(1003, "binary only");
      }
    }
  };

  stream.on("data", (chunk: Buffer) => {
    alive = true;
    if (closing) return;
    pending =
      pending.length === 0
        ? chunk
        : Buffer.concat([pending, chunk]);
    parse();
  });
  stream.on("drain", handlers.drain);
  stream.on("end", () => stream.end());
  stream.on("close", finish);
  parse();

  return {
    send: (bytes) =>
      closing || gone
        ? true
        : stream.write(encodeFrame(2, bytes)),
    close,
    pause: () => stream.pause(),
    resume: () => stream.resume(),
  };
};
