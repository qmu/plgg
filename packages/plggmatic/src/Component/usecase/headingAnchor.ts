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
 * A permalink at the end of a document heading: pointing
 * at the heading reveals a clipboard icon, and a click
 * copies the heading's link (codeCopyInitScript). Assistive technology reads the heading itself.
 * {@link headingAnchorSystemCss} reveals the icon on
 * hover after the heading text.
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

const clipboardMask =
  "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.3%22%3E%3Crect%20x%3D%225.5%22%20y%3D%221.5%22%20width%3D%228%22%20height%3D%2210%22%20rx%3D%221.5%22%2F%3E%3Cpath%20d%3D%22M3.5%204.5v8.5a1.5%201.5%200%200%200%201.5%201.5h6%22%2F%3E%3C%2Fsvg%3E\")";
const tickMask =
  "url(\"data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.6%22%3E%3Cpath%20d%3D%22M3%208.5l3.2%203L13%204.5%22%2F%3E%3C%2Fsvg%3E\")";

export const headingAnchorSystemCss: SoftStr =
  `${headingLink}{display:inline-block;width:.8em;height:.8em;margin:0;margin-inline-start:.45em;vertical-align:-.05em;opacity:0;cursor:pointer}` +
  `${link}::before{content:"";display:block;width:100%;height:100%;background:currentColor;mask:${clipboardMask} center/contain no-repeat;-webkit-mask:${clipboardMask} center/contain no-repeat}` +
  `${link}[data-copied]::before{mask-image:${tickMask};-webkit-mask-image:${tickMask}}` +
  `${heading}:hover ${link},${link}[data-copied]{opacity:1}` +
  `@media ${maxWidth("lg")}{${headingLink}{display:none}}`;

export const headingAnchorAppearanceCss = (
  theme: Theme,
): SoftStr =>
  `${headingLink}{padding:0;color:${colorVar(theme)("muted")};text-decoration:none}${headingLink}:hover{color:${colorVar(theme)("text")}}`;
