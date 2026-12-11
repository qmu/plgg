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
} from "plggstrap/Meta/model/classHooks";
import {
  type Html,
  nav,
  a,
  span,
  attr,
  class_,
  text,
} from "plgg-view";
import { colorVar } from "plggstrap/Style/model/token";
import { defaultTheme } from "plggstrap/Style/model/theme";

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
 * A quiet line under the page: the previous page's title
 * after a left chevron, the next page's before a right
 * one. The direction words stay for assistive technology
 * only.
 */
export const docPagerCss: SoftStr =
  `${box}{display:flex;justify-content:space-between;` +
  `gap:1rem;margin-top:32px;padding-top:12px;` +
  `border-top:1px solid ${cvar("border")};max-width:46em}` +
  `${item}{display:inline-flex;align-items:center;` +
  `gap:.35rem;min-width:0;padding:.15rem .35rem;` +
  `margin-inline:-.35rem;text-decoration:none;` +
  `color:${cvar("muted")}}` +
  `${item}[data-dir="next"]{margin-left:auto}` +
  `${item}::before,${item}::after{flex:none;` +
  `width:.42rem;height:.42rem;` +
  `border-right:1.5px solid currentColor;` +
  `border-bottom:1.5px solid currentColor}` +
  `${item}[data-dir="prev"]::before{content:"";` +
  `transform:rotate(135deg)}` +
  `${item}[data-dir="next"]::after{content:"";` +
  `transform:rotate(-45deg)}` +
  `.${docPagerDirClass}{position:absolute;width:1px;` +
  `height:1px;overflow:hidden;clip-path:inset(50%);` +
  `white-space:nowrap}` +
  `.${docPagerTitleClass}{font-size:13px;` +
  `line-height:20px;font-weight:400;overflow:hidden;` +
  `text-overflow:ellipsis;white-space:nowrap}`;
