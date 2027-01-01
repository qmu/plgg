import { createCipheriv } from "node:crypto";
import {
  type Server,
  type Socket,
  createServer,
} from "node:net";
import {
  constants,
  createDeflate,
} from "node:zlib";

/*
 * A small but real RFB 3.8 server over TCP, for the specs,
 * the browser test and the example: it keeps a screen, paints
 * what is clicked, scrolled and typed on it, and sends it
 * ZRLE-compressed. Not part of the published entries.
 */
export type FakeOptions = Readonly<{
  password?: string;
  username?: string;
  width?: number;
  height?: number;
}>;

export type FakeVnc = Readonly<{
  port: number;
  /** What clients did, in order: `key 97 down`, … */
  log: ReadonlyArray<string>;
  /** Breaks every connection, as a crash would. */
  drop: () => void;
  copyText: (text: string) => void;
  close: () => Promise<void>;
}>;

// 3 × 5 glyphs, five rows of three bits
const glyphs: Readonly<Record<string, string>> = {
  a: "25755",
  b: "65656",
  c: "34443",
  d: "65556",
  e: "74647",
  f: "74644",
  g: "34553",
  h: "55755",
  i: "72227",
  j: "11152",
  k: "55655",
  l: "44447",
  m: "57755",
  n: "65555",
  o: "25552",
  p: "65644",
  q: "25563",
  r: "65655",
  s: "34216",
  t: "72222",
  u: "55557",
  v: "55552",
  w: "55775",
  x: "55255",
  y: "55222",
  z: "71247",
  "0": "75557",
  "1": "26227",
  "2": "61247",
  "3": "61216",
  "4": "55711",
  "5": "74616",
  "6": "34757",
  "7": "71122",
  "8": "75757",
  "9": "75716",
  "-": "00700",
  ".": "00002",
  "!": "22202",
  ":": "02020",
};

const desKey = (password: string): Buffer =>
  Buffer.from(
    Array.from({ length: 8 }, (_, i) => {
      const byte = Buffer.from(password)[i] ?? 0;
      return Array.from(
        { length: 8 },
        (__, bit) =>
          ((byte >> bit) & 1) << (7 - bit),
      ).reduce((a, b) => a | b, 0);
    }),
  );

const expectedAnswer = (
  password: string,
  challenge: Buffer,
): Buffer => {
  const key = desKey(password);
  // triple DES under one key three times over is DES
  const cipher = createCipheriv(
    "des-ede3-ecb",
    Buffer.concat([key, key, key]),
    null,
  );
  cipher.setAutoPadding(false);
  return Buffer.concat([
    cipher.update(challenge),
    cipher.final(),
  ]);
};

const u16 = (value: number): Buffer =>
  Buffer.from([value >> 8, value & 255]);
const u32 = (value: number): Buffer =>
  Buffer.concat([
    u16(value >>> 16),
    u16(value & 65535),
  ]);
const text = (value: string): Buffer =>
  Buffer.concat([
    u32(value.length),
    Buffer.from(value, "latin1"),
  ]);

export const startFakeVnc = (
  options: FakeOptions = {},
  port = 0,
): Promise<FakeVnc> => {
  const width = options.width ?? 640;
  const height = options.height ?? 400;
  const screen = Buffer.alloc(width * height * 3);
  const log: Array<string> = [];
  const sockets = new Set<Socket>();
  const painted = new Set<() => void>();
  let version = 1;
  let caret = 0;
  let bar = 120;

  const fill = (
    x: number,
    y: number,
    w: number,
    h: number,
    color: readonly [number, number, number],
  ): void => {
    for (
      let row = Math.max(0, y);
      row < Math.min(height, y + h);
      row++
    ) {
      for (
        let column = Math.max(0, x);
        column < Math.min(width, x + w);
        column++
      ) {
        screen.set(
          color,
          (row * width + column) * 3,
        );
      }
    }
  };
  const write = (
    value: string,
    x: number,
    y: number,
    size: number,
    color: readonly [number, number, number],
  ): void =>
    Array.from(value.toLowerCase()).forEach(
      (c, i) =>
        Array.from(glyphs[c] ?? "").forEach(
          (row, r) =>
            [0, 1, 2].forEach((column) => {
              if (
                (Number(row) >> (2 - column)) &
                1
              ) {
                fill(
                  x + (i * 4 + column) * size,
                  y + r * size,
                  size,
                  size,
                  color,
                );
              }
            }),
        ),
    );
  const changed = (): void => {
    version++;
    painted.forEach((f) => f());
  };
  const drawBar = (): void => {
    fill(
      width - 24,
      40,
      16,
      height - 48,
      [40, 70, 100],
    );
    fill(width - 24, bar, 16, 40, [240, 180, 60]);
  };

  fill(0, 0, width, height, [24, 50, 78]);
  fill(0, 0, width, 30, [230, 234, 240]);
  write("remote screen", 12, 8, 3, [24, 50, 78]);
  fill(20, 50, width - 64, 60, [250, 250, 250]);
  drawBar();

  const typed = (keysym: number): void => {
    if (keysym > 32 && keysym < 127) {
      write(
        String.fromCharCode(keysym),
        32 + caret * 20,
        68,
        5,
        [30, 30, 30],
      );
    }
    if (keysym >= 32 && keysym < 127) caret++;
    if (keysym === 0xff0d) {
      caret = 0;
      fill(
        20,
        50,
        width - 64,
        60,
        [250, 250, 250],
      );
    }
  };

  async function* chunks(
    socket: Socket,
  ): AsyncGenerator<Buffer, void, number> {
    // answers each `next(n)` with exactly n bytes
    let buffer = Buffer.alloc(0);
    let need = yield buffer;
    for await (const chunk of socket) {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= need) {
        const part = buffer.subarray(0, need);
        buffer = buffer.subarray(need);
        need = yield part;
      }
    }
  }

  const serve = async (
    socket: Socket,
  ): Promise<void> => {
    const source = chunks(socket);
    await source.next(0);
    const read = async (
      count: number,
    ): Promise<Buffer> => {
      if (count === 0) return Buffer.alloc(0);
      const got = await source.next(count);
      if (got.value instanceof Buffer) {
        return got.value;
      }
      throw new Error("closed");
    };
    const deflate = createDeflate();
    const compress = (
      data: Buffer,
    ): Promise<Buffer> =>
      new Promise((resolve) => {
        const parts: Array<Buffer> = [];
        const collect = (part: Buffer): void => {
          parts.push(part);
        };
        deflate.on("data", collect);
        deflate.write(data);
        deflate.flush(
          constants.Z_SYNC_FLUSH,
          () => {
            deflate.off("data", collect);
            resolve(Buffer.concat(parts));
          },
        );
      });

    socket.write("RFB 003.008\n");
    await read(12);
    const plain = options.username !== undefined;
    const kind = plain
      ? 19
      : options.password === undefined
        ? 1
        : 2;
    socket.write(Buffer.from([1, kind]));
    await read(1);
    let admitted = true;
    if (kind === 2) {
      const challenge = Buffer.from(
        Array.from(
          { length: 16 },
          (_, i) => i * 15 + 7,
        ),
      );
      socket.write(challenge);
      admitted = expectedAnswer(
        options.password ?? "",
        challenge,
      ).equals(await read(16));
    } else if (plain) {
      socket.write(Buffer.from([0, 2]));
      await read(2);
      socket.write(
        Buffer.concat([
          Buffer.from([0, 2]),
          u32(259),
          u32(256),
        ]),
      );
      await read(4);
      const sizes = await read(8);
      const user = await read(
        sizes.readUInt32BE(0),
      );
      const pass = await read(
        sizes.readUInt32BE(4),
      );
      admitted =
        user.toString() === options.username &&
        pass.toString() === options.password;
    }
    if (!admitted) {
      log.push("login refused");
      socket.end(
        Buffer.concat([
          u32(1),
          text("wrong password"),
        ]),
      );
      return;
    }
    log.push("login");
    socket.write(u32(0));
    await read(1);
    socket.write(
      Buffer.concat([
        u16(width),
        u16(height),
        Buffer.alloc(16),
        text("plgg-vnc demo"),
      ]),
    );

    let seen = 0;
    let wanted = false;
    let busy = false;
    const update = async (): Promise<void> => {
      if (!wanted || busy || seen === version) {
        return;
      }
      wanted = false;
      busy = true;
      seen = version;
      const parts: Array<Buffer> = [];
      for (let y = 0; y < height; y += 64) {
        for (let x = 0; x < width; x += 64) {
          parts.push(Buffer.from([0]));
          const w = Math.min(64, width - x);
          for (
            let row = y;
            row < Math.min(height, y + 64);
            row++
          ) {
            const from = (row * width + x) * 3;
            parts.push(
              Buffer.from(
                screen.subarray(
                  from,
                  from + w * 3,
                ),
              ),
            );
          }
        }
      }
      const data = await compress(
        Buffer.concat(parts),
      );
      socket.write(
        Buffer.concat([
          Buffer.from([0, 0, 0, 1]),
          u16(0),
          u16(0),
          u16(width),
          u16(height),
          u32(16),
          u32(data.length),
          data,
        ]),
      );
      busy = false;
      await update();
    };
    const onPaint = (): void => void update();
    painted.add(onPaint);
    socket.on("close", () =>
      painted.delete(onPaint),
    );

    let buttons = 0;
    for (;;) {
      const message = (await read(1))[0];
      if (message === 0) await read(19);
      else if (message === 2) {
        const head = await read(3);
        await read(head.readUInt16BE(1) * 4);
      } else if (message === 3) {
        const request = await read(9);
        if (request[0] === 0) seen = 0;
        wanted = true;
        await update();
      } else if (message === 4) {
        const key = await read(7);
        const keysym = key.readUInt32BE(3);
        log.push(
          `key ${keysym} ${key[0] === 1 ? "down" : "up"}`,
        );
        if (key[0] === 1) {
          typed(keysym);
          changed();
        }
      } else if (message === 5) {
        const event = await read(5);
        const mask = event[0] ?? 0;
        const x = event.readUInt16BE(1);
        const y = event.readUInt16BE(3);
        const fresh = mask & ~buttons;
        buttons = mask;
        if (fresh === 0) continue;
        log.push(`button ${fresh} at ${x},${y}`);
        if (fresh & 24) {
          bar = Math.max(
            40,
            Math.min(
              height - 48,
              bar + (fresh & 8 ? -20 : 20),
            ),
          );
          drawBar();
        } else {
          fill(
            x - 8,
            y - 8,
            16,
            16,
            fresh & 1
              ? [230, 80, 80]
              : [90, 200, 120],
          );
        }
        changed();
      } else if (message === 6) {
        const head = await read(7);
        const copied = await read(
          head.readUInt32BE(3),
        );
        log.push(
          `clipboard ${copied.toString("latin1")}`,
        );
      } else {
        socket.destroy();
        return;
      }
    }
  };

  const server: Server = createServer(
    (socket) => {
      sockets.add(socket);
      socket.on("error", () => undefined);
      socket.on("close", () => {
        sockets.delete(socket);
        log.push("closed");
      });
      serve(socket).catch(() => socket.destroy());
    },
  );
  const drop = (): void =>
    sockets.forEach((socket) => socket.destroy());
  return new Promise((resolve, reject) => {
    server.on("error", reject);
    server.listen(port, "127.0.0.1", () => {
      const address = server.address();
      resolve({
        port:
          address !== null &&
          typeof address === "object"
            ? address.port
            : port,
        log,
        drop,
        copyText: (value) =>
          sockets.forEach((socket) =>
            socket.write(
              Buffer.concat([
                Buffer.from([3, 0, 0, 0]),
                text(value),
              ]),
            ),
          ),
        close: () =>
          new Promise((done) => {
            server.close(() => done());
            drop();
          }),
      });
    });
  });
};
