import {
  constants,
  createDeflate,
} from "node:zlib";
import { isNone } from "plgg";
import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import { makeInflate } from "plgg-vnc/Rfb/usecase/inflate";

/** Pieces of one zlib stream, flushed as a VNC server does. */
const flushed = async (
  pieces: ReadonlyArray<Uint8Array>,
  options: Readonly<{
    level?: number;
    strategy?: number;
  }>,
): Promise<
  ReadonlyArray<Uint8Array<ArrayBuffer>>
> => {
  const stream = createDeflate(options);
  const out: Array<Uint8Array<ArrayBuffer>> = [];
  for (const piece of pieces) {
    const parts: Array<Buffer> = [];
    const collect = (b: Buffer): void => {
      parts.push(b);
    };
    stream.on("data", collect);
    stream.write(piece);
    await new Promise<void>((done) =>
      stream.flush(constants.Z_SYNC_FLUSH, () =>
        done(),
      ),
    );
    stream.off("data", collect);
    out.push(
      Uint8Array.from(Buffer.concat(parts)),
    );
  }
  return out;
};

// repetitive, noisy and repeated-from-before content, past
// the 32 KiB window
const noise = (size: number, seed: number) => {
  let state = seed;
  return Uint8Array.from({ length: size }, () => {
    state =
      (Math.imul(state, 1103515245) + 12345) >>>
      0;
    return state >>> 24;
  });
};
const words = Uint8Array.from(
  Buffer.from(
    Array.from(
      { length: 6000 },
      (_, i) => `row ${(i * i) % 977} `,
    ).join(""),
  ),
);
const pieces = [
  Uint8Array.from([1, 2, 3]),
  words,
  noise(40000, 7),
  new Uint8Array(100000),
  words,
  noise(300, 9),
  words.slice(0, 5000),
];

test("inflates every flushed piece of one stream, whatever its blocks", async () => {
  const kinds = [
    { level: 0 },
    { level: 1 },
    { level: 9 },
    { strategy: constants.Z_FIXED },
    { strategy: constants.Z_HUFFMAN_ONLY },
    { strategy: constants.Z_RLE },
  ];
  const checks = await Promise.all(
    kinds.map(async (options) => {
      const inflate = makeInflate();
      const packed = await flushed(
        pieces,
        options,
      );
      return packed.every((piece, i) => {
        const got = inflate(piece, 200000);
        return (
          !isNone(got) &&
          Buffer.from(got.content).equals(
            pieces[i] ?? new Uint8Array(0),
          )
        );
      });
    }),
  );
  return all(
    checks.map((same) => check(same, toBe(true))),
  );
});

test("refuses what is broken, cut off, or larger than allowed", async () => {
  const [packed = new Uint8Array(0)] =
    await flushed([words], {});
  const failing = (
    input: Uint8Array<ArrayBuffer>,
    limit = 200000,
  ) =>
    check(
      isNone(makeInflate()(input, limit)),
      toBe(true),
    );
  return all([
    failing(Uint8Array.from([1, 2, 3, 4])),
    failing(packed.slice(0, 2000)),
    failing(packed, 1000),
    // a reserved block type
    failing(Uint8Array.from([0x78, 0x9c, 7, 0])),
    // a fixed block that copies from before the start
    failing(
      Uint8Array.from([0x78, 0x9c, 3, 2, 0]),
    ),
    // a dynamic block that repeats a length before any
    failing(
      Uint8Array.from([
        0x78, 0x9c, 4, 0, 2, 0, 0,
      ]),
    ),
    // a preset dictionary
    failing(
      Uint8Array.from([0x78, 0x20 | 0x1b, 0]),
    ),
    // a stored block whose length check is wrong
    failing(
      Uint8Array.from([
        0x78, 0x9c, 0, 1, 0, 0, 0,
      ]),
    ),
  ]);
});
