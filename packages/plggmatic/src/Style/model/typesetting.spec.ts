import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import {
  defaultTypesetting,
  unitOf,
  halves,
  stepSize,
  gridLine,
  typesetCss,
  typesetInkCss,
} from "plggmatic/Style/model/typesetting";

const t = defaultTypesetting;

test("the grid unit is one body line", () =>
  all([
    check(unitOf(t), toBe(26)),
    check(halves(t)(3), toBe(39)),
  ]));

test("headings step up the ratio and land on the grid", () =>
  all([
    check(stepSize(t)(2), toBe(19)),
    check(
      gridLine(t)(stepSize(t)(3)) % 13,
      toBe(0),
    ),
    check(
      gridLine(t)(stepSize(t)(2)) % 13,
      toBe(0),
    ),
    check(gridLine(t)(t.size), toBe(26)),
  ]));

test("every vertical distance is whole half units", () => {
  const css = typesetCss(".doc", t);
  const offGrid = [
    ...css.matchAll(
      /margin(?:-top)?:(\d+(?:\.\d+)?)px/g,
    ),
  ]
    .map((m) => Number(m[1]))
    .filter((n) => n % 6.5 !== 0);
  return all([
    check(offGrid.length, toBe(0)),
    check(
      css.includes("max-width:38em"),
      toBe(true),
    ),
  ]);
});

test("space and ink stay apart", () => {
  const space = typesetCss(".doc", t);
  const ink = typesetInkCss(".doc", {
    text: "T",
    muted: "M",
    rule: "R",
    hair: "H",
    wash: "W",
    surface: "S",
    mono: "mono",
    radius: "0",
    fade: "F",
  });
  return all([
    check(
      /[{;](?:color|background|border(?:-top|-left|-bottom)?):/.test(
        space,
      ),
      toBe(false),
    ),
    check(
      /[{;](?:font-size|margin|line-height):/.test(
        ink,
      ),
      toBe(false),
    ),
    check(/[<>&]/.test(space + ink), toBe(false)),
  ]);
});
