import {
  test,
  check,
  all,
  toContain,
} from "plgg-test";
import { kitCss } from "plggstrap/Shell/usecase/kit";
import { defaultTheme } from "plggstrap/Style";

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

test("a disclosure is a named box that grows around its content; card strips set columns apart", () => {
  const css = kitCss(defaultTheme);
  return all([
    check(
      css,
      toContain(
        ".pm-disclosure:not([open]) summary{display:inline-block;",
      ),
    ),
    check(
      css,
      toContain(".pm-strip-cards .pm-strip-column{overflow:hidden}"),
    ),
    check(
      css,
      toContain(
        ".pm-strip-cards,.pm-strip-viewport:has(.pm-strip-cards){background:var(--pm-surface-2)}",
      ),
    ),
    check(
      css,
      toContain(
        ".pm-stage-top{flex:0 1 auto;min-height:0;max-height:60%;overflow:auto}",
      ),
    ),
    check(
      css,
      toContain('.pm-state[data-pm-state="running"]{color:'),
    ),
  ]);
});

test("small actions, flat and quiet disclosures, a drop target and a banner", () => {
  const css = kitCss(defaultTheme);
  return all([
    check(css, toContain(".pm-btn-sm{min-height:2rem;")),
    check(css, toContain(".pm-disclosure-flat summary:first-of-type{display:none}")),
    check(css, toContain(".pm-composer[data-drop]{outline:2px dashed ")),
    check(css, toContain("@media (min-width:1280px){.pm-compact-only{display:none}}")),
    check(css, toContain(".pm-banner{margin-top:1rem;")),
    check(css, toContain(".pm-shell .pm-strip-column .pm-shell-body .pm-actions-list{max-inline-size:none}")),
    check(css, toContain(".pm-shell:has(.pm-strip-bar:not(:empty)) .pm-doc-trail{display:none}")),
  ]);
});
