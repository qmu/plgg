import {
  type Option,
  type SoftStr,
  matchOption,
} from "plgg";
import {
  docPagerClass,
  docPagerLinkClass,
  docPagerDirClass,
  docPagerTitleClass,
} from "plggmatic/Meta/model/classHooks";
import {
  type Html,
  nav,
  a,
  span,
  attr,
  class_,
  text,
} from "plgg-view";
import {
  colorVar,
  defaultTheme,
} from "plggmatic/Style";

const cvar = colorVar(defaultTheme);

/** A neighbouring page: its title and where it lives. */
export type DocPagerLink = Readonly<{
  title: SoftStr;
  href: SoftStr;
}>;

/**
 * The pager's props. `label` names the landmark;
 * `previousLabel` / `nextLabel` are the small words over
 * each title, in the language being read.
 */
export type DocPagerProps = Readonly<{
  label: SoftStr;
  previousLabel: SoftStr;
  nextLabel: SoftStr;
  previous: Option<DocPagerLink>;
  next: Option<DocPagerLink>;
}>;

const link =
  (dir: SoftStr, rel: SoftStr) =>
  (l: DocPagerLink): Html<never, "a"> =>
    a(
      [
        attr("href", l.href),
        attr("rel", rel),
        attr("data-dir", rel),
        class_(docPagerLinkClass),
      ],
      [
        span(
          [class_(docPagerDirClass)],
          [text(dir)],
        ),
        span(
          [class_(docPagerTitleClass)],
          [text(l.title)],
        ),
      ],
    );

const slot = (
  o: Option<DocPagerLink>,
  build: (l: DocPagerLink) => Html<never, "a">,
): ReadonlyArray<Html<never, "a">> =>
  matchOption(
    (): ReadonlyArray<Html<never, "a">> => [],
    (
      l: DocPagerLink,
    ): ReadonlyArray<Html<never, "a">> => [
      build(l),
    ],
  )(o);

/**
 * The foot of a document page: the page before and the
 * page after in the reading order, so a reader can go on
 * without returning to the sidebar. Static links.
 */
export const docPager = (
  props: DocPagerProps,
): Html<never, "nav"> =>
  nav(
    [
      class_(docPagerClass),
      attr("aria-label", props.label),
    ],
    [
      ...slot(
        props.previous,
        link(props.previousLabel, "prev"),
      ),
      ...slot(
        props.next,
        link(props.nextLabel, "next"),
      ),
    ],
  );

export {
  docPagerClass,
  docPagerLinkClass,
  docPagerDirClass,
  docPagerTitleClass,
};

const box = `.${docPagerClass}`;
const item = `${box} a.${docPagerLinkClass}`;

/**
 * Two cells on the document grid: the previous page on
 * the left, the next on the right, each a bordered box
 * with a small direction word over the title.
 */
export const docPagerCss: SoftStr =
  `${box}{display:grid;` +
  `grid-template-columns:1fr 1fr;gap:14px;` +
  `margin-top:56px;max-width:46em}` +
  `${item}{display:flex;flex-direction:column;` +
  `padding:14px 21px;text-decoration:none;` +
  `border:1px solid ${cvar("border")};` +
  `color:${cvar("text")}}` +
  `${item}:hover{border-color:${cvar("primary-base")}}` +
  `${item}[data-dir="next"]{grid-column:2;` +
  `text-align:right}` +
  `.${docPagerDirClass}{font-size:13px;` +
  `line-height:28px;color:${cvar("muted")}}` +
  `.${docPagerTitleClass}{font-size:16px;` +
  `line-height:28px;font-weight:600}` +
  `@media (max-width:639px){${box}{` +
  `grid-template-columns:1fr}` +
  `${item}[data-dir="next"]{grid-column:1}}`;
