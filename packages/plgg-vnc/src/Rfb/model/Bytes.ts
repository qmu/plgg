/**
 * Raw protocol bytes, always over a plain `ArrayBuffer` so
 * they can go to `WebSocket.send` and `ImageData` directly.
 */
export type Bytes = Uint8Array<ArrayBuffer>;

/**
 * An indexed byte read. A read past the end is 0: every
 * caller checks the length of what it consumed afterwards,
 * so a short buffer is reported once, not at each read.
 */
export const at = (
  bytes: ArrayLike<number>,
  index: number,
): number => bytes[index] ?? 0;

export const u16 = (
  bytes: Uint8Array,
  index: number,
): number =>
  at(bytes, index) * 256 + at(bytes, index + 1);

export const u32 = (
  bytes: Uint8Array,
  index: number,
): number =>
  u16(bytes, index) * 65536 +
  u16(bytes, index + 2);

export const u16Bytes = (
  value: number,
): ReadonlyArray<number> => [
  (value >>> 8) & 255,
  value & 255,
];

export const u32Bytes = (
  value: number,
): ReadonlyArray<number> => [
  ...u16Bytes(value >>> 16),
  ...u16Bytes(value),
];

export const concatBytes = (
  parts: ReadonlyArray<Uint8Array>,
): Bytes => {
  // byte-buffer seam: one allocation, filled in place
  const out = new Uint8Array(
    parts.reduce((n, p) => n + p.length, 0),
  );
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};

/** RFB text is Latin-1: one byte is one code point. */
export const latin1 = (
  bytes: Uint8Array,
): string => {
  // chunked: a spread of a whole clipboard would overflow
  // the argument list
  let out = "";
  for (let i = 0; i < bytes.length; i += 4096) {
    out += String.fromCharCode(
      ...bytes.subarray(i, i + 4096),
    );
  }
  return out;
};

/** What Latin-1 cannot carry becomes `?`. */
export const latin1Bytes = (
  value: string,
): Bytes =>
  Uint8Array.from(
    Array.from(value, (c) => {
      const code = c.codePointAt(0) ?? 63;
      return code < 256 ? code : 63;
    }),
  );
