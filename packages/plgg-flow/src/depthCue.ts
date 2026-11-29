import type { Camera, Point3 } from "plgg-board";

/** How far the camera has turned off the plain front,
 * eased: nothing at the front views (the plain one and
 * the slight 正面 turn), the whole cue by the 立体 one. */
export const depthCue = (
  camera: Camera,
): number =>
  eased(
    (2 *
      Math.hypot(
        Math.sin(camera.yaw / 2),
        Math.sin(camera.pitch / 2),
      ) -
      0.32) /
      0.36,
  );
const eased = (t: number): number =>
  clamp(t) * clamp(t) * (3 - 2 * clamp(t));
const clamp = (t: number): number =>
  Math.min(1, Math.max(0, t));

export type Ink = Readonly<{
  width: number;
  opacity: number;
}>;
export const plainInk: Ink = {
  width: 1,
  opacity: 1,
};

/** The weight and strength of a stroke at screen depth
 * `z` among strokes from `far` to `near`: the nearest
 * heavier and full, the farthest lighter and fainter but
 * still legible; without a cue every stroke is plain. */
export const depthInk =
  (cue: number, far: number, near: number) =>
  (z: number): Ink =>
    cue <= 0 || near - far < 1
      ? plainInk
      : inkAt(
          cue,
          clamp((z - far) / (near - far)),
        );
const inkAt = (cue: number, t: number): Ink => ({
  width: 1 + cue * (0.7 * t - 0.3),
  opacity: 1 - cue * 0.5 * (1 - t),
});

export type Facet =
  | "top"
  | "bottom"
  | "front"
  | "back"
  | "side";
/** Which side of a box a painted face is, from the way
 * it faces (y runs down the screen). */
export const facet = (normal: Point3): Facet =>
  Math.abs(normal.y) >= Math.abs(normal.x) &&
  Math.abs(normal.y) >= Math.abs(normal.z)
    ? normal.y < 0
      ? "top"
      : "bottom"
    : Math.abs(normal.z) >= Math.abs(normal.x)
      ? normal.z > 0
        ? "front"
        : "back"
      : "side";

/** A node's anchor on the ground plane: its footprint
 * (the box dropped straight onto the plane) and the drop
 * line from the box's back face down to it. */
export type Anchor = Readonly<{
  footprint: readonly Point3[];
  drop: readonly [Point3, Point3];
}>;
export const anchorOf =
  (at: (p: Point3) => Point3, ground: number) =>
  (
    position: Point3,
    size: Readonly<{
      width: number;
      height: number;
    }>,
    depth: number,
  ): Anchor => ({
    footprint: [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x = 0, y = 0]) =>
      at({
        x: position.x + (x * size.width) / 2,
        y: position.y + (y * size.height) / 2,
        z: ground,
      }),
    ),
    drop: [
      at({
        ...position,
        z: Math.max(ground, position.z - depth),
      }),
      at({ ...position, z: ground }),
    ],
  });

/** How a node's painted face is toned off the front, in
 * theme tokens: its top lifts toward the paper, its flank
 * and back sink toward the ink, as far as the turn
 * (`--cue`) goes; the front keeps its plain tone. The
 * face's plain tone is `--facet-base`. */
export const facetFill = (f: Facet): string =>
  f === "front"
    ? ""
    : `;fill:color-mix(in srgb,var(--facet-base),${f === "top" ? "var(--paper)" : "var(--ink)"} calc(var(--cue,0) * ${facetMix[f]}%))`;
const facetMix: Readonly<Record<Facet, number>> =
  {
    top: 60,
    side: 14,
    bottom: 22,
    back: 22,
    front: 0,
  };

/** The anchors' ink, in theme tokens: a soft footprint
 * and a thin dashed drop line. */
export const footprintStyle =
  "fill:color-mix(in srgb,var(--ink) 9%,transparent);stroke:color-mix(in srgb,var(--ink) 14%,transparent);stroke-width:0.75";
export const dropStyle =
  "fill:none;stroke:var(--pencil,var(--ink));stroke-width:0.75;stroke-dasharray:2 3";
