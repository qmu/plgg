import {
  test,
  check,
  all,
  toBe,
  toContain,
} from "plgg-test";
import { renderToString } from "plgg-view";
import {
  defaultTheme,
  maxWidth,
} from "plggmatic/Style";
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

test("heading anchors sit outside the heading flow and hide when the shell gutter narrows", () => {
  const heading = ":is(h1,h2,h3,h4)[id]";
  const link = `a.${headingAnchorClass}`;
  return all([
    check(
      headingAnchorSystemCss,
      toContain(
        `${heading}:has(${link}){position:relative}`,
      ),
    ),
    check(
      headingAnchorSystemCss,
      toContain(
        `${heading} ${link}{position:absolute;inset-inline-end:100%`,
      ),
    ),
    check(
      headingAnchorSystemCss,
      toContain(
        `@media ${maxWidth("lg")}{${heading} ${link}{display:none}}`,
      ),
    ),
  ]);
});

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
