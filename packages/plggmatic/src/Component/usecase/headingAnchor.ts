import { type SoftStr } from "plgg";
import {
  type Html,
  type Phrasing,
  a,
  attr,
  class_,
} from "plgg-view";
import { headingAnchorClass } from "plggmatic/Meta/model/classHooks";
import { type Theme } from "plggmatic/Style/model/theme";
import { colorVar } from "plggmatic/Style/model/token";

export { headingAnchorClass };

/**
 * A document heading's own text as a link to the heading:
 * every heading (h1-h6) with an id is clickable and takes
 * the reader to its fragment, so its address can be taken
 * from the location bar. Nothing is added beside the text.
 * {@link headingAnchorSystemCss} keeps it reading as a
 * heading; {@link headingAnchorAppearanceCss} gives it the
 * theme's text colour.
 */
export const headingAnchor = <Msg>(
  id: SoftStr,
  children: ReadonlyArray<Phrasing<Msg>>,
): Html<Msg, "a"> =>
  a(
    [
      class_(headingAnchorClass),
      attr("href", `#${id}`),
    ],
    children,
  );

const link = `a.${headingAnchorClass}`;
const heading = ":is(h1,h2,h3,h4,h5,h6)[id]";
const headingLink = `${heading} ${link}`;

export const headingAnchorSystemCss: SoftStr = `${headingLink}{color:inherit;font:inherit;text-decoration:none;cursor:pointer}`;

export const headingAnchorAppearanceCss = (
  theme: Theme,
): SoftStr =>
  `${headingLink}{padding:.04em .3em;margin-inline:-.3em;border-radius:0;background:none;color:${colorVar(theme)("text")};text-decoration:none;box-decoration-break:clone;-webkit-box-decoration-break:clone}` +
  `${headingLink}:is(:hover,:focus-visible){background:color-mix(in srgb,${colorVar(theme)("text")} 7%,transparent);color:${colorVar(theme)("text")};text-decoration:none;outline:0}`;
