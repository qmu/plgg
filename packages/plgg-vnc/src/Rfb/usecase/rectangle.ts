import {
  type Option,
  box,
  isNone,
  none,
  some,
} from "plgg";
import {
  type Bytes,
  at,
  u16,
  u32,
} from "plgg-vnc/Rfb/model/Bytes";
import {
  type Area,
  type Rfb,
  emit,
  fail,
  take,
} from "plgg-vnc/Rfb/model/Step";
import { protocolViolation } from "plgg-vnc/Rfb/model/VncFailure";
import { type Inflate } from "plgg-vnc/Rfb/usecase/inflate";

/** RFB encoding numbers this client asks for. */
export const encoding = {
  raw: 0,
  copyRect: 1,
  rre: 2,
  hextile: 5,
  zrle: 16,
  desktopSize: -223,
  cursor: -239,
} as const;

/*
 * Pixels are painted into a rectangle's own RGBA buffer
 * through a 32-bit view. The session asks the server for
 * exactly the byte order `ImageData` has, so a pixel is one
 * little-endian word and only the opaque alpha is added.
 * The loops are the byte-buffer seam.
 */
const opaque = 0xff000000;

const pixel = (
  bytes: Uint8Array,
  index: number,
): number =>
  (at(bytes, index) |
    (at(bytes, index + 1) << 8) |
    (at(bytes, index + 2) << 16) |
    opaque) >>>
  0;

type Canvas = Readonly<{
  width: number;
  rgba: Bytes;
  words: Uint32Array;
}>;

const canvasFor = (area: Area): Canvas => {
  const rgba = new Uint8Array(
    area.width * area.height * 4,
  );
  return {
    width: area.width,
    rgba,
    words: new Uint32Array(rgba.buffer),
  };
};

const fill = (
  canvas: Canvas,
  part: Area,
  color: number,
): void => {
  for (let row = 0; row < part.height; row++) {
    const start =
      (part.y + row) * canvas.width + part.x;
    canvas.words.fill(
      color,
      start,
      start + part.width,
    );
  }
};

const draw = (
  canvas: Canvas,
  part: Area,
  colorAt: (index: number) => number,
): void => {
  for (let row = 0; row < part.height; row++) {
    for (
      let column = 0;
      column < part.width;
      column++
    ) {
      canvas.words[
        (part.y + row) * canvas.width +
          part.x +
          column
      ] = colorAt(row * part.width + column);
    }
  }
};

/** The tiles an area is cut into, in reading order and in
 * the area's own coordinates. */
const tiles = function* (
  area: Area,
  size: number,
): Generator<Area, void, void> {
  for (let y = 0; y < area.height; y += size) {
    for (let x = 0; x < area.width; x += size) {
      yield {
        x,
        y,
        width: Math.min(size, area.width - x),
        height: Math.min(size, area.height - y),
      };
    }
  }
};

const inside = (
  part: Area,
  whole: Area,
): boolean =>
  part.x + part.width <= whole.width &&
  part.y + part.height <= whole.height;

function* rawRectangle(area: Area): Rfb<Bytes> {
  const bytes = yield* take(
    area.width * area.height * 4,
  );
  const canvas = canvasFor(area);
  canvas.rgba.set(bytes);
  for (
    let i = 3;
    i < canvas.rgba.length;
    i += 4
  ) {
    canvas.rgba[i] = 255;
  }
  return canvas.rgba;
}

function* rreRectangle(area: Area): Rfb<Bytes> {
  const head = yield* take(8);
  const canvas = canvasFor(area);
  canvas.words.fill(pixel(head, 4));
  for (
    let left = u32(head, 0);
    left > 0;
    left--
  ) {
    const bytes = yield* take(12);
    const part: Area = {
      x: u16(bytes, 4),
      y: u16(bytes, 6),
      width: u16(bytes, 8),
      height: u16(bytes, 10),
    };
    if (!inside(part, area)) {
      return yield* fail(
        protocolViolation(
          "An RRE subrectangle lies outside its rectangle",
        ),
      );
    }
    fill(canvas, part, pixel(bytes, 0));
  }
  return canvas.rgba;
}

function* hextileRectangle(
  area: Area,
): Rfb<Bytes> {
  const canvas = canvasFor(area);
  // both carry over from tile to tile
  let background = opaque;
  let foreground = opaque;
  for (const tile of tiles(area, 16)) {
    const flags = at(yield* take(1), 0);
    if (flags & 1) {
      const raw = yield* take(
        tile.width * tile.height * 4,
      );
      draw(canvas, tile, (i) =>
        pixel(raw, i * 4),
      );
      continue;
    }
    if (flags & 2) {
      background = pixel(yield* take(4), 0);
    }
    if (flags & 4) {
      foreground = pixel(yield* take(4), 0);
    }
    fill(canvas, tile, background);
    if (!(flags & 8)) continue;
    const count = at(yield* take(1), 0);
    const size = flags & 16 ? 6 : 2;
    const parts = yield* take(count * size);
    for (let i = 0; i < count; i++) {
      const end = (i + 1) * size;
      const place = at(parts, end - 2);
      const extent = at(parts, end - 1);
      const part: Area = {
        x: place >> 4,
        y: place & 15,
        width: (extent >> 4) + 1,
        height: (extent & 15) + 1,
      };
      if (!inside(part, tile)) {
        return yield* fail(
          protocolViolation(
            "A Hextile subrectangle lies outside its tile",
          ),
        );
      }
      fill(
        canvas,
        {
          ...part,
          x: tile.x + part.x,
          y: tile.y + part.y,
        },
        flags & 16
          ? pixel(parts, i * size)
          : foreground,
      );
    }
  }
  return canvas.rgba;
}

/** Paints one decompressed ZRLE rectangle; `none` if the data
 * does not describe exactly this area. */
export const decodeZrle = (
  area: Area,
  data: Bytes,
): Option<Bytes> => {
  const canvas = canvasFor(area);
  let position = 0;
  const byte = (): number => at(data, position++);
  const compactPixel = (): number => {
    const color = pixel(data, position);
    position += 3;
    return color;
  };
  const runLength = (): number => {
    let length = 1;
    let more = byte();
    while (more === 255) {
      length += 255;
      more = byte();
    }
    return length + more;
  };
  for (const tile of tiles(area, 64)) {
    const kind = byte();
    const size = tile.width * tile.height;
    if (kind === 0) {
      const start = position;
      draw(canvas, tile, (i) =>
        pixel(data, start + i * 3),
      );
      position += size * 3;
    } else if (kind === 1) {
      fill(canvas, tile, compactPixel());
    } else if (kind <= 16) {
      const palette = Array.from(
        { length: kind },
        compactPixel,
      );
      const depth =
        kind === 2 ? 1 : kind <= 4 ? 2 : 4;
      const stride = Math.ceil(
        (tile.width * depth) / 8,
      );
      const start = position;
      draw(canvas, tile, (i) => {
        const bit = (i % tile.width) * depth;
        const packed = at(
          data,
          start +
            Math.floor(i / tile.width) * stride +
            (bit >> 3),
        );
        return (
          palette[
            (packed >> (8 - depth - (bit & 7))) &
              ((1 << depth) - 1)
          ] ?? opaque
        );
      });
      position += stride * tile.height;
    } else if (kind >= 128 && kind !== 129) {
      const palette = Array.from(
        { length: kind - 128 },
        compactPixel,
      );
      let color = opaque;
      let left = 0;
      let done = 0;
      draw(canvas, tile, () => {
        if (left === 0) {
          if (kind === 128) {
            color = compactPixel();
            left = runLength();
          } else {
            const index = byte();
            color =
              palette[index & 127] ?? opaque;
            left = index & 128 ? runLength() : 1;
          }
          done += left;
        }
        left--;
        return color;
      });
      if (done !== size) return none();
    } else {
      return none();
    }
    if (position > data.length) return none();
  }
  return some(canvas.rgba);
};

function* zrleRectangle(
  area: Area,
  inflate: Inflate,
): Rfb<Bytes> {
  const size = u32(yield* take(4), 0);
  const packed = yield* take(size);
  const tileCount =
    Math.ceil(area.width / 64) *
    Math.ceil(area.height / 64);
  // the worst a valid rectangle can need: every pixel a run
  // of its own (3 + 1 bytes), plus each tile's palette
  const data = inflate(
    packed,
    area.width * area.height * 4 +
      tileCount * 400,
  );
  const painted = isNone(data)
    ? none()
    : decodeZrle(area, data.content);
  return isNone(painted)
    ? yield* fail(
        protocolViolation(
          "A ZRLE rectangle could not be decoded",
        ),
      )
    : painted.content;
}

function* cursorShape(area: Area): Rfb<void> {
  const pixels = yield* rawRectangle(area);
  const stride = Math.ceil(area.width / 8);
  const mask = yield* take(stride * area.height);
  for (
    let i = 0;
    i < area.width * area.height;
    i++
  ) {
    const column = i % area.width;
    const row = Math.floor(i / area.width);
    const shown =
      (at(mask, row * stride + (column >> 3)) >>
        (7 - (column & 7))) &
      1;
    pixels[i * 4 + 3] = shown * 255;
  }
  yield* emit(
    box("CursorChanged")({ area, rgba: pixels }),
  );
}

/** Reads one rectangle's body and reports what it did. */
export function* rectangle(
  area: Area,
  kind: number,
  inflate: Inflate,
): Rfb<void> {
  const painting = {
    [encoding.raw]: () => rawRectangle(area),
    [encoding.rre]: () => rreRectangle(area),
    [encoding.hextile]: () =>
      hextileRectangle(area),
    [encoding.zrle]: () =>
      zrleRectangle(area, inflate),
  }[kind];
  if (painting !== undefined) {
    const rgba = yield* painting();
    if (rgba.length > 0) {
      yield* emit(box("Painted")({ area, rgba }));
    }
  } else if (kind === encoding.copyRect) {
    const from = yield* take(4);
    yield* emit(
      box("Copied")({
        area,
        fromX: u16(from, 0),
        fromY: u16(from, 2),
      }),
    );
  } else if (kind === encoding.cursor) {
    yield* cursorShape(area);
  } else {
    yield* fail(
      protocolViolation(
        `The server used encoding ${kind}, which was not asked for`,
      ),
    );
  }
}
