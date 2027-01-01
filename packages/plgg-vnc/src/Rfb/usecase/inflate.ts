import { type Option, none, some } from "plgg";
import {
  type Bytes,
  at,
} from "plgg-vnc/Rfb/model/Bytes";

/*
 * ZRLE compresses the whole session as ONE zlib stream that
 * is flushed after each rectangle. The platform's
 * DecompressionStream is asynchronous and does not say when
 * a flush has come through, so the stream is inflated here:
 * synchronously, a rectangle at a time.
 *
 * Bit and byte buffers are an irreducible imperative seam;
 * the state between rectangles is the 32 KiB window.
 */
const windowSize = 32768;
const maxCodeLength = 15;
const tableBits = 9;

// prettier-ignore
const lengthBase = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
// prettier-ignore
const lengthExtra = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
// prettier-ignore
const distanceBase = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
// prettier-ignore
const distanceExtra = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
// prettier-ignore
const codeLengthOrder = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];

/**
 * A canonical Huffman code: how many codes there are of each
 * length, the symbols in code order, and — for codes of up
 * to nine bits — a direct table of `symbol << 4 | length`.
 */
type Huffman = Readonly<{
  counts: Uint16Array;
  symbols: Uint16Array;
  table: Uint16Array;
}>;

const huffman = (
  lengths: ReadonlyArray<number>,
): Huffman => {
  const counts = new Uint16Array(
    maxCodeLength + 1,
  );
  for (const length of lengths) {
    counts[length] = at(counts, length) + 1;
  }
  counts[0] = 0;
  const offsets = new Uint16Array(
    maxCodeLength + 2,
  );
  const codes = new Uint16Array(
    maxCodeLength + 2,
  );
  for (let i = 1; i <= maxCodeLength; i++) {
    offsets[i + 1] =
      at(offsets, i) + at(counts, i);
    codes[i + 1] =
      (at(codes, i) + at(counts, i)) << 1;
  }
  const symbols = new Uint16Array(lengths.length);
  const table = new Uint16Array(1 << tableBits);
  lengths.forEach((length, symbol) => {
    if (length === 0) return;
    const slot = at(offsets, length);
    symbols[slot] = symbol;
    offsets[length] = slot + 1;
    const code = at(codes, length);
    codes[length] = code + 1;
    if (length > tableBits) return;
    // codes arrive most significant bit first, the stream
    // is read least significant bit first
    let reversed = 0;
    for (let i = 0; i < length; i++) {
      reversed |=
        ((code >>> i) & 1) << (length - 1 - i);
    }
    for (
      let i = reversed;
      i < table.length;
      i += 1 << length
    ) {
      table[i] = (symbol << 4) | length;
    }
  });
  return { counts, symbols, table };
};

const run = (
  count: number,
  value: number,
): ReadonlyArray<number> =>
  Array.from({ length: count }, () => value);

const fixedLiterals = huffman([
  ...run(144, 8),
  ...run(112, 9),
  ...run(24, 7),
  ...run(8, 8),
]);
const fixedDistances = huffman(run(30, 5));

/** Inflates the next flushed piece, or `none` if it is broken
 * or would grow beyond `limit` bytes. */
export type Inflate = (
  input: Bytes,
  limit: number,
) => Option<Bytes>;

export const makeInflate = (): Inflate => {
  let history: Bytes = new Uint8Array(0);
  let started = false;

  return (input, limit) => {
    let position = 0;
    let bitBuffer = 0;
    let bitCount = 0;
    let broken = false;
    let out = new Uint8Array(
      history.length +
        Math.min(limit, input.length * 4) +
        1024,
    );
    out.set(history);
    let length = history.length;
    const end = history.length + limit;

    const refill = (): void => {
      while (
        bitCount <= 23 &&
        position < input.length
      ) {
        bitBuffer |=
          at(input, position++) << bitCount;
        bitCount += 8;
      }
    };
    const bits = (count: number): number => {
      refill();
      if (bitCount < count) {
        broken = true;
        return 0;
      }
      const value =
        bitBuffer & ((1 << count) - 1);
      bitBuffer >>>= count;
      bitCount -= count;
      return value;
    };
    // gives back the whole bytes read ahead
    const alignToByte = (): void => {
      position -= bitCount >> 3;
      bitBuffer = 0;
      bitCount = 0;
    };
    const reserve = (more: number): void => {
      if (length + more > end) {
        broken = true;
      } else if (length + more > out.length) {
        const grown = new Uint8Array(
          Math.max(out.length * 2, length + more),
        );
        grown.set(out);
        out = grown;
      }
    };
    const symbol = (code: Huffman): number => {
      refill();
      const entry = at(
        code.table,
        bitBuffer & ((1 << tableBits) - 1),
      );
      if (entry !== 0) {
        const size = entry & 15;
        if (size > bitCount) {
          broken = true;
          return 0;
        }
        bitBuffer >>>= size;
        bitCount -= size;
        return entry >>> 4;
      }
      let value = 0;
      let first = 0;
      let index = 0;
      for (
        let size = 1;
        size <= maxCodeLength && !broken;
        size++
      ) {
        value |= bits(1);
        const count = at(code.counts, size);
        if (value - count < first) {
          return at(
            code.symbols,
            index + (value - first),
          );
        }
        index += count;
        first = (first + count) << 1;
        value <<= 1;
      }
      broken = true;
      return 0;
    };
    const stored = (): void => {
      alignToByte();
      const size =
        at(input, position) +
        at(input, position + 1) * 256;
      const check =
        at(input, position + 2) +
        at(input, position + 3) * 256;
      position += 4;
      if (
        (size ^ check) !== 65535 ||
        position + size > input.length
      ) {
        broken = true;
        return;
      }
      reserve(size);
      if (broken) return;
      out.set(
        input.subarray(position, position + size),
        length,
      );
      length += size;
      position += size;
    };
    const compressed = (
      literals: Huffman,
      distances: Huffman,
    ): void => {
      while (!broken) {
        const code = symbol(literals);
        if (broken || code === 256) return;
        if (code < 256) {
          reserve(1);
          if (broken) return;
          out[length++] = code;
          continue;
        }
        const size =
          at(lengthBase, code - 257) +
          bits(at(lengthExtra, code - 257));
        const far = symbol(distances);
        const distance =
          at(distanceBase, far) +
          bits(at(distanceExtra, far));
        if (
          size === 0 ||
          distance === 0 ||
          distance > length
        ) {
          broken = true;
          return;
        }
        reserve(size);
        if (broken) return;
        // byte by byte: the copy may overlap itself
        for (let i = 0; i < size; i++) {
          out[length] = at(
            out,
            length - distance,
          );
          length++;
        }
      }
    };
    const dynamic = (): void => {
      const literalCount = bits(5) + 257;
      const distanceCount = bits(5) + 1;
      const orderCount = bits(4) + 4;
      const order = run(19, 0).slice();
      for (let i = 0; i < orderCount; i++) {
        order[at(codeLengthOrder, i)] = bits(3);
      }
      const code = huffman(order);
      const total = literalCount + distanceCount;
      const lengths: Array<number> = [];
      while (lengths.length < total && !broken) {
        const next = symbol(code);
        if (next < 16) {
          lengths.push(next);
        } else if (next === 16) {
          if (lengths.length === 0) {
            broken = true;
            return;
          }
          lengths.push(
            ...run(
              3 + bits(2),
              at(lengths, lengths.length - 1),
            ),
          );
        } else {
          lengths.push(
            ...run(
              next === 17
                ? 3 + bits(3)
                : 11 + bits(7),
              0,
            ),
          );
        }
      }
      if (lengths.length !== total) {
        broken = true;
        return;
      }
      compressed(
        huffman(lengths.slice(0, literalCount)),
        huffman(lengths.slice(literalCount)),
      );
    };

    if (!started) {
      // zlib header: deflate, a valid check, no dictionary
      const header =
        at(input, 0) * 256 + at(input, 1);
      if (
        (at(input, 0) & 15) !== 8 ||
        header % 31 !== 0 ||
        (at(input, 1) & 32) !== 0
      ) {
        return none();
      }
      started = true;
      position = 2;
    }
    while (
      !broken &&
      position - (bitCount >> 3) < input.length
    ) {
      const last = bits(1) === 1;
      const kind = bits(2);
      if (kind === 0) stored();
      else if (kind === 1)
        compressed(fixedLiterals, fixedDistances);
      else if (kind === 2) dynamic();
      else broken = true;
      if (last) break;
    }
    if (broken) return none();
    const result = out.slice(
      history.length,
      length,
    );
    history = out.slice(
      Math.max(0, length - windowSize),
      length,
    );
    return some(result);
  };
};
