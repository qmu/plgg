import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import {
  buttonMask,
  toRemote,
  wheelClicks,
} from "plgg-vnc/Input/usecase/pointer";

test("maps a point of a scaled screen, and keeps it inside", () => {
  const shown = {
    left: 100,
    top: 50,
    width: 320,
    height: 200,
  };
  const screen = { width: 640, height: 400 };
  const at = (x: number, y: number) =>
    toRemote({ x, y }, shown, screen);
  return all([
    check(at(100, 50), toEqual({ x: 0, y: 0 })),
    check(
      at(260, 150),
      toEqual({ x: 320, y: 200 }),
    ),
    check(
      at(9999, -9),
      toEqual({ x: 639, y: 0 }),
    ),
  ]);
});

test("reorders the mouse buttons", () =>
  all([
    check(buttonMask(1), toBe(1)),
    check(buttonMask(2), toBe(4)),
    check(buttonMask(4), toBe(2)),
    check(buttonMask(7), toBe(7)),
    check(buttonMask(8), toBe(0)),
  ]));

test("adds small scrolls up and turns them into wheel clicks", () => {
  const zero = { x: 0, y: 0 };
  const first = wheelClicks(
    { x: 0, y: 30 },
    0,
    zero,
  );
  const second = wheelClicks(
    { x: 0, y: 30 },
    0,
    first.rest,
  );
  return all([
    check(first.buttons, toEqual([])),
    check(second.buttons, toEqual([16])),
    check(second.rest, toEqual({ x: 0, y: 10 })),
    check(
      wheelClicks({ x: 0, y: -3 }, 1, zero)
        .buttons,
      toEqual([8]),
    ),
    check(
      wheelClicks({ x: -60, y: 110 }, 0, zero)
        .buttons,
      toEqual([16, 16, 32]),
    ),
    check(
      wheelClicks({ x: 0, y: 99999 }, 0, zero)
        .buttons.length,
      toBe(10),
    ),
  ]);
});
