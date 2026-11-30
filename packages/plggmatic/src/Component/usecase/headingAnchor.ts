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
} from "plggmatic/Style";

export { headingAnchorClass };

/**
 * A static permalink at the start of a document heading.
 * Readers can point to the heading to follow or copy its
 * link. Assistive technology reads the heading itself.
 * {@link headingAnchorSystemCss} places the # marker and
 * reveals it on hover. {@link headingAnchorAppearanceCss}
 * gives the link its theme colour and decoration.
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

export const headingAnchorSystemCss: SoftStr =
  `${link}{display:inline-block;margin-inline-end:.35em;opacity:0}` +
  `${link}::before{content:"#"}` +
  `${heading}:hover ${link}{opacity:1}`;

export const headingAnchorAppearanceCss = (
  theme: Theme,
): SoftStr =>
  `${heading} ${link}{color:${colorVar(theme)("primary-base")};text-decoration:none}`;
