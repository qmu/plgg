import { matchesOrigin } from "plggstrap/Meta/model/origin";
import {
  type SoftStr,
  type Option,
  matchOption,
} from "plgg";
import {
  type Html,
  type Attribute,
  attr,
} from "plgg-view";
import {
  type Parts,
  rowWith,
  columnWith,
} from "plggstrap/Layout/usecase/combinators";
import { cssPrefix } from "plggstrap/Meta/model/identity";

/**
 * The MARKERS the navigation runtime navigates by, and the
 * combinators that stamp them. Framework-owned on purpose:
 * a product must never have to spell one of these strings
 * in its own JavaScript for the strip to work, because a
 * string a consumer types is a contract no compiler
 * checks. Import the constant, or use the combinator.
 */

/** The element holding the strip's columns. */
export const stripAttr: SoftStr = `data-${cssPrefix}-strip`;

/**
 * A PLACEABLE document column. Its value is the column's
 * own route, so the runtime can compare what is on screen
 * to what the URL says without a side table.
 */
export const columnAttr: SoftStr = `data-${cssPrefix}-column`;

/**
 * The passage a column is showing, when it is showing one.
 * Carried on the element so the runtime can compare the
 * screen to the URL by VALUE — a column at the right route
 * but the wrong passage is a different column.
 */
export const spanAttr: SoftStr = `data-${cssPrefix}-span`;

/**
 * The single entry point the runtime publishes on
 * `window`. One name, so the pointer, the keyboard and an
 * assistant all drive the same code — there is no second
 * navigation path to diverge from.
 */
export const navHookName: SoftStr = `__${cssPrefix}Nav`;

/** A {@link rowWith} marked as the navigable strip. */
export const strip = <Msg>(
  parts: Parts,
  children: ReadonlyArray<Html<Msg>>,
): Html<Msg> =>
  rowWith([attr(stripAttr, "")], parts, children);

/**
 * A {@link columnWith} marked as a placeable document
 * column at `route`. The runtime fetches a route's own
 * page, takes the element carrying this marker, and puts
 * it in the strip — which is sound only because a column
 * renders identically wherever it sits.
 */
export const documentColumn = <Msg>(
  route: SoftStr,
  span: Option<SoftStr>,
  parts: Parts,
  children: ReadonlyArray<Html<Msg>>,
): Html<Msg> =>
  columnWith(
    [
      attr(columnAttr, route),
      ...matchOption<
        SoftStr,
        ReadonlyArray<Attribute<Msg>>
      >(
        () => [],
        (quoted: SoftStr) => [
          attr(spanAttr, quoted),
        ],
      )(span),
    ],
    parts,
    children,
  );

/**
 * COLUMNS ACROSS SITES. A page names, in its head, the
 * other sites whose pages it will open as columns
 * (partners) and the sites it lets open its own pages as
 * columns (embedders) — each an exact origin, separated
 * by spaces. A column from another site is that site's
 * page in a frame of its own: the browser keeps it out
 * of this page, and nothing of it is ever placed in this
 * document.
 */
export const matchesOriginScript =
  matchesOrigin.toString();
export const partnersMeta: SoftStr = `${cssPrefix}-partners`;
export const embeddersMeta: SoftStr = `${cssPrefix}-embedders`;
/** The parameter a page is asked for as a column by. */
export const embedParam: SoftStr = `${cssPrefix}-embed`;
/** Set on the root of a page shown as another site's
 * column: its own chrome stands down. */
export const embeddedAttr: SoftStr = `data-${cssPrefix}-embedded`;
/** The frame a column from another site is shown in. */
export const frameClass: SoftStr = `${cssPrefix}-frame`;

/** Set on a partner's page held at the top level, beside
 * this whole site: the page left of it keeps its own
 * header and sidebar, and the partner's page, asked for
 * as a site (`embedParam` = `site`), keeps its own. */
export const sitePaneAttr: SoftStr = `data-${cssPrefix}-site-pane`;

/** Set on a partner's column once its page has answered. */
export const frameReadyAttr: SoftStr = `data-${cssPrefix}-frame-ready`;

/** The structure of a column from another site, and of
 * a page while it is shown as one. */
export const frameCss = (p: SoftStr): SoftStr => `
.${p}-frame{flex:1 1 auto;min-height:0;width:100%;border-style:none}
[data-${p}-embedded] :is(.${p}-shell-bar,.${p}-shell-side,.${p}-shell-backdrop,.${p}-shell-head,.${p}-trail){display:none}
[data-${p}-embedded] .${p}-shell-page{flex:1 1 0;width:100%;min-width:0;max-width:none}
[data-${p}-embedded] .${p}-row{overflow-x:hidden}
body:has([data-${p}-site-pane]:not([data-${p}-native-pane])){display:flex;height:100dvh;margin:0;overflow:hidden}
body:has([data-${p}-site-pane]:not([data-${p}-native-pane])) *:not(body * *):not(script,noscript,style,[data-${p}-site-pane]){flex:1 1 0;min-width:0;height:100dvh;overflow:auto}
[data-${p}-site-pane]{display:flex;flex-direction:column;flex:1 1 0;min-width:0;height:100dvh}
[data-${p}-site-pane]:not([data-${p}-native-pane]) *:not([data-${p}-site-pane] * *):is(header){display:none}
[data-${p}-site-pane] .${p}-frame{height:100%}
@media (max-width:720px){body:has([data-${p}-site-pane]:not([data-${p}-native-pane])) *:not(body * *):not(script,noscript,style,[data-${p}-site-pane]){display:none}}
`;
