import {
  test,
  check,
  all,
  toBe,
  toContain,
} from "plgg-test";
import { renderToString, text } from "plgg-view";
import { defaultTheme } from "plggstrap/Style";
import {
  headingAnchor,
  headingAnchorClass,
  headingAnchorSystemCss,
  headingAnchorAppearanceCss,
} from "plggstrap/Component/usecase/headingAnchor";
import {
  kitSystemCss,
  kitAppearanceCss,
} from "plggstrap/Shell/usecase/kit";

test("headingAnchor makes the heading's own text a link to its fragment", () =>
  check(
    renderToString(
      headingAnchor("section-2", [
        text("Section"),
      ]),
    ),
    toBe(
      `<a class="${headingAnchorClass}" href="#section-2">Section</a>`,
    ),
  ));

test("every heading level reads as a heading, not a link", () =>
  all([
    check(
      headingAnchorSystemCss,
      toContain(
        `:is(h1,h2,h3,h4,h5,h6)[id] a.${headingAnchorClass}{color:inherit;font:inherit;text-decoration:none`,
      ),
    ),
    check(
      kitSystemCss(defaultTheme).includes(
        headingAnchorSystemCss,
      ),
      toBe(true),
    ),
    check(
      kitAppearanceCss(defaultTheme).includes(
        headingAnchorAppearanceCss(defaultTheme),
      ),
      toBe(true),
    ),
  ]));
