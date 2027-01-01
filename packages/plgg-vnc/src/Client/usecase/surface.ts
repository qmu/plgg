import {
  type Option,
  fromNullable,
  isNone,
  some,
} from "plgg";
import { type Bytes } from "plgg-vnc/Rfb/model/Bytes";
import { type Area } from "plgg-vnc/Rfb/model/Step";

/** The canvas a remote screen is drawn on. */
export type Surface = Readonly<{
  resize: (width: number, height: number) => void;
  paint: (area: Area, rgba: Bytes) => void;
  copy: (
    area: Area,
    fromX: number,
    fromY: number,
  ) => void;
  cursor: (area: Area, rgba: Bytes) => void;
  clearCursor: () => void;
}>;

const imageOf = (
  area: Area,
  rgba: Bytes,
): ImageData =>
  new ImageData(
    new Uint8ClampedArray(
      rgba.buffer,
      rgba.byteOffset,
      rgba.byteLength,
    ),
    area.width,
    area.height,
  );

/** A cursor as CSS, drawn through a canvas of its own. An
 * empty or unusable shape falls back to the normal arrow,
 * so the pointer never disappears. */
const cursorCss = (
  owner: Document,
  area: Area,
  rgba: Bytes,
): string => {
  if (
    !rgba.some((v, i) => i % 4 === 3 && v > 0)
  ) {
    return "default";
  }
  const canvas = owner.createElement("canvas");
  canvas.width = area.width;
  canvas.height = area.height;
  const context = canvas.getContext("2d");
  if (context === null) return "default";
  context.putImageData(imageOf(area, rgba), 0, 0);
  return `url(${canvas.toDataURL()}) ${area.x} ${area.y}, default`;
};

/** `none` when the canvas already belongs to another kind of
 * context. */
export const canvasSurface = (
  canvas: HTMLCanvasElement,
): Option<Surface> => {
  const found = fromNullable(
    canvas.getContext("2d", { alpha: false }),
  );
  if (isNone(found)) return found;
  const context = found.content;
  return some({
    resize: (width, height) => {
      // assigning a size clears a canvas, so what was shown
      // is put back until the server repaints it
      const before =
        canvas.width > 0 && canvas.height > 0
          ? some(
              context.getImageData(
                0,
                0,
                canvas.width,
                canvas.height,
              ),
            )
          : fromNullable<ImageData>(null);
      canvas.width = width;
      canvas.height = height;
      if (before.__tag === "Some") {
        context.putImageData(
          before.content,
          0,
          0,
        );
      }
    },
    paint: (area, rgba) =>
      context.putImageData(
        imageOf(area, rgba),
        area.x,
        area.y,
      ),
    copy: (area, fromX, fromY) =>
      area.width > 0 && area.height > 0
        ? context.drawImage(
            canvas,
            fromX,
            fromY,
            area.width,
            area.height,
            area.x,
            area.y,
            area.width,
            area.height,
          )
        : undefined,
    cursor: (area, rgba) => {
      canvas.style.cursor = cursorCss(
        canvas.ownerDocument,
        area,
        rgba,
      );
    },
    clearCursor: () => {
      canvas.style.cursor = "";
    },
  });
};
