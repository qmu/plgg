import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { renderToString } from "plgg-view";
import { defaultTheme } from "plggmatic/Style";
import {
  headingAnchor,
  headingAnchorClass,
  headingAnchorSystemCss,
  headingAnchorAppearanceCss,
} from "plggmatic/Component/usecase/headingAnchor";
import {
  kitSystemCss,
  kitAppearanceCss,
} from "plggmatic/Shell/usecase/kit";

test("headingAnchor links to the given fragment outside the accessibility tree and tab order", () =>
  check(
    renderToString(headingAnchor("section-2")),
    toBe(
      `<a class="${headingAnchorClass}" href="#section-2" aria-hidden="true" tabindex="-1"></a>`,
    ),
  ));

test("the kit reveals heading anchors only on heading hover", () =>
  all([
    check(
      kitSystemCss(defaultTheme).includes(
        headingAnchorSystemCss,
      ),
      toBe(true),
    ),
    check(
      headingAnchorSystemCss.includes(
        "opacity:0",
      ),
      toBe(true),
    ),
    check(
      headingAnchorSystemCss.includes(
        `:hover a.${headingAnchorClass}{opacity:1}`,
      ),
      toBe(true),
    ),
    check(
      headingAnchorSystemCss.includes(":focus"),
      toBe(false),
    ),
    check(
      kitAppearanceCss(defaultTheme).includes(
        headingAnchorAppearanceCss(defaultTheme),
      ),
      toBe(true),
    ),
  ]));
