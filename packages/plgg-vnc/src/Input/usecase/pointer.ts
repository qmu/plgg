/** A point or a size, in whatever unit. */
export type Point = Readonly<{
  x: number;
  y: number;
}>;

export type Box2 = Readonly<{
  left: number;
  top: number;
  width: number;
  height: number;
}>;

const clamp = (
  value: number,
  size: number,
): number =>
  Math.max(
    0,
    Math.min(size - 1, Math.floor(value)),
  );

/** Where on the remote screen a point of the page lies, when
 * the screen is shown at any size. */
export const toRemote = (
  point: Point,
  shown: Box2,
  screen: Readonly<{
    width: number;
    height: number;
  }>,
): Point => ({
  x: clamp(
    ((point.x - shown.left) * screen.width) /
      Math.max(1, shown.width),
    screen.width,
  ),
  y: clamp(
    ((point.y - shown.top) * screen.height) /
      Math.max(1, shown.height),
    screen.height,
  ),
});

/** The DOM orders left, right, middle; RFB left, middle,
 * right. Back and forward have no RFB counterpart. */
export const buttonMask = (
  buttons: number,
): number =>
  (buttons & 1) |
  ((buttons & 4) >> 1) |
  ((buttons & 2) << 1);

/** Scrolling not yet turned into wheel clicks. */
export type WheelRest = Point;

const pixelsPerClick = 50;
const pixelsPerUnit = [1, 19, 400];

/**
 * RFB has no scroll distance, only wheel clicks: buttons 4–7
 * (up, down, left, right). Distances are added up so that a
 * touchpad's small steps are neither lost nor each made into
 * a whole click.
 */
export const wheelClicks = (
  delta: Point,
  mode: number,
  rest: WheelRest,
): Readonly<{
  rest: WheelRest;
  buttons: ReadonlyArray<number>;
}> => {
  const unit = pixelsPerUnit[mode] ?? 1;
  const x = rest.x + delta.x * unit;
  const y = rest.y + delta.y * unit;
  const across = Math.trunc(x / pixelsPerClick);
  const down = Math.trunc(y / pixelsPerClick);
  const clicks = (
    count: number,
    back: number,
    forth: number,
  ): ReadonlyArray<number> =>
    Array.from(
      { length: Math.min(10, Math.abs(count)) },
      () => (count < 0 ? back : forth),
    );
  return {
    rest: {
      x: x - across * pixelsPerClick,
      y: y - down * pixelsPerClick,
    },
    buttons: [
      ...clicks(down, 8, 16),
      ...clicks(across, 32, 64),
    ],
  };
};
