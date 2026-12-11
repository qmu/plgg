import {
  test,
  check,
  all,
  toContain,
} from "plgg-test";
import { kitCss } from "plggmatic/Shell/usecase/kit";
import { defaultTheme } from "plggmatic/Style";

test("the graph part frames a drawing and marks its nodes", () => {
  const css = kitCss(defaultTheme);
  return all([
    check(
      css,
      toContain(
        ".pm-graph{min-width:0;overflow:auto}",
      ),
    ),
    check(
      css,
      toContain(
        ".pm-graph-edge-soft{stroke-dasharray:3 3}",
      ),
    ),
  ]);
});

test("an embedded view can take the whole screen and hide the rest", () =>
  check(
    kitCss(defaultTheme),
    toContain(
      "body.pm-embed-open *:not(.pm-embed-full):not(.pm-embed-full *):not(:has(.pm-embed-full)){visibility:hidden}",
    ),
  ));

test("the workbench lays columns in a strip and centres an empty stage", () => {
  const css = kitCss(defaultTheme);
  return all([
    check(
      css,
      toContain(
        ".pm-strip-viewport{flex:1 1 0;min-width:0;overflow:auto hidden;",
      ),
    ),
    check(
      css,
      toContain(
        ".pm-stage[data-pm-empty]{justify-content:center}",
      ),
    ),
    check(
      css,
      toContain(
        ".pm-stage[data-pm-empty] .pm-stage-busy,.pm-stage:not([data-pm-empty]) .pm-stage-idle{display:none}",
      ),
    ),
  ]);
});
