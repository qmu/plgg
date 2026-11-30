import { type SoftStr } from "plgg";
import {
  type Html,
  a,
  attr,
  class_,
} from "plgg-view";
import { headingAnchorClass } from "plggmatic/Meta/model/classHooks";
import {
  type Theme,
  colorVar,
  maxWidth,
} from "plggmatic/Style";

export { headingAnchorClass };

/**
 * A static permalink at the start of a document heading.
 * Readers can point to the heading to follow or copy its
 * link. Assistive technology reads the heading itself.
 * {@link headingAnchorSystemCss} reveals the # marker
 * on hover in the desktop gutter.
 * {@link headingAnchorAppearanceCss} gives the link
 * its theme colour and decoration.
 */
export const headingAnchor = (
  id: SoftStr,
): Html<never, "a"> =>
  a(
    [
      class_(headingAnchorClass),
      attr("href", `#${id}`),
      attr("aria-hidden", "true"),
      attr("tabindex", "-1"),
    ],
    [],
  );

const link = `a.${headingAnchorClass}`;
const heading = ":is(h1,h2,h3,h4)[id]";
const headingLink = `${heading} ${link}`;

export const headingAnchorSystemCss: SoftStr =
  `${heading}:has(${link}){position:relative}` +
  `${headingLink}{position:absolute;inset-inline-end:100%;margin:0;opacity:0}` +
  `${link}::before{content:"#"}` +
  `${heading}:hover ${link}{opacity:1}` +
  `@media ${maxWidth("lg")}{${headingLink}{display:none}}`;

export const headingAnchorAppearanceCss = (
  theme: Theme,
): SoftStr =>
  `${headingLink}{padding:0;padding-inline-end:.25em;color:${colorVar(theme)("primary-base")};text-decoration:none}`;
