import type {
  Bounds,
  DrawLabel,
  Point,
  Point3,
} from "plgg-board";
import {
  labelWidth,
  labelLines,
  lineHeight,
} from "plgg-flow/nodeSize";

type Interval = readonly [number, number];

// The closest free position is the anchor itself or a
// boundary of one of the occupied intervals.
const nearest = (
  origin: number,
  occupied: readonly Interval[],
  extent: number,
  half: number,
) => {
  const candidates = [
    origin,
    half,
    extent - half,
    ...occupied.flat(),
  ].filter((p) =>
    occupied.every(
      ([lo, hi]) => p <= lo || p >= hi,
    ),
  );
  const cost = (p: number) =>
    Math.abs(p - origin) +
    2 * Math.max(0, half - p, p + half - extent);
  return candidates.reduce((a, b) =>
    cost(b) < cost(a) ? b : a,
  );
};

/** Set a screen-facing caption on its projected rim. When a
 * tray is edge-on there may be no free spot on the rim;
 * use the nearest clear row and keep the anchor for a leader. */
export const trayCaption = (
  label: DrawLabel,
  rim: readonly Point3[],
  occupied: readonly DrawLabel[],
  frame: Point,
  scale: number,
): DrawLabel => {
  const halfWidth =
    (labelWidth(label.text) * (12 / 15) * scale) /
    2;
  const halfHeight =
    ((16 +
      (labelLines(label.text).length - 1) *
        lineHeight) *
      scale) /
    2;
  const pad = 2 * scale;
  const spots = rim.flatMap((a, i) => {
    const b = rim[(i + 1) % rim.length]!;
    return [0.5, 0.25, 0.75, 0, 0.125, 0.875].map(
      (t) => ({
        x: a.x + t * (b.x - a.x),
        y: a.y + t * (b.y - a.y),
        z: a.z + t * (b.z - a.z),
      }),
    );
  });
  // the name stands just above its rim point, clear of
  // the frame's line, so it needs no halo to read
  const place = (anchor: Point3) => {
    const x = anchor.x,
      y = anchor.y - halfHeight - pad;
    const rows: Interval[] = [],
      columns: Interval[] = [];
    for (const { box } of occupied) {
      const left = box.left - halfWidth - pad,
        right = box.right + halfWidth + pad,
        top = box.top - halfHeight - pad,
        bottom = box.bottom + halfHeight + pad;
      if (x > left && x < right)
        rows.push([top, bottom]);
      if (y > top && y < bottom)
        columns.push([left, right]);
    }
    const choices = [
      {
        x,
        y: nearest(y, rows, frame.y, halfHeight),
      },
      {
        x: nearest(
          x,
          columns,
          frame.x,
          halfWidth,
        ),
        y,
      },
    ].map((p) => ({
      ...p,
      anchor,
      distance:
        Math.hypot(p.x - x, p.y - y) +
        2 *
          (Math.max(
            0,
            halfWidth - p.x,
            p.x + halfWidth - frame.x,
          ) +
            Math.max(
              0,
              halfHeight - p.y,
              p.y + halfHeight - frame.y,
            )),
    }));
    return choices.reduce((a, b) =>
      a.distance <= b.distance ? a : b,
    );
  };
  // Prefer the middle of the top edge on a clear frame.
  const first = place(spots[0]!);
  const chosen =
    first.distance === 0
      ? first
      : spots.slice(1).reduce((best, p) => {
          if (best.distance === 0) return best;
          const next = place(p);
          return next.distance < best.distance
            ? next
            : best;
        }, first);
  const { x, y, anchor } = chosen;
  const box: Bounds = {
    left: x - halfWidth,
    right: x + halfWidth,
    top: y - halfHeight,
    bottom: y + halfHeight,
  };
  return {
    ...label,
    point: anchor,
    box,
    matrix: [
      scale,
      0,
      0,
      scale,
      box.left,
      box.bottom,
    ],
  };
};
