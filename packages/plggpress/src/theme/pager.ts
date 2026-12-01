import {
  type Option,
  type SoftStr,
  fromNullable,
  mapOption,
  none,
} from "plgg";
import { type Html } from "plggpress/framework";
import {
  docPager,
  type DocPagerLink,
} from "plggmatic";
import {
  type SiteConfig,
  type SidebarItem,
  type SidebarGroup,
  type Language,
} from "plggpress/SiteConfig/model/SiteConfig";
import {
  href,
  isExternalHref,
  samePath,
} from "plggpress/Href/usecase/href";

/** A page in the reading order. */
type Entry = Readonly<{
  title: SoftStr;
  link: SoftStr;
}>;

const leaves = (
  items: ReadonlyArray<SidebarItem>,
): ReadonlyArray<Entry> =>
  items.flatMap(
    (item: SidebarItem): ReadonlyArray<Entry> => [
      ...(item.link.__tag === "Some" &&
      !isExternalHref(item.link.content)
        ? [
            {
              title: item.text,
              link: item.link.content,
            },
          ]
        : []),
      ...leaves(item.items),
    ],
  );

/**
 * The site's reading order: every internal sidebar link,
 * top to bottom, the way a reader walks the sidebar.
 */
export const readingOrder = (
  config: SiteConfig,
): ReadonlyArray<Entry> =>
  config.sidebar.flatMap(
    (g: SidebarGroup): ReadonlyArray<Entry> =>
      leaves(g.items),
  );

/** Whether the build is in Japanese, by its language. */
const japanese = (config: SiteConfig): boolean =>
  config.languages === undefined ||
  config.languages.__tag === "None"
    ? true
    : config.languages.content.some(
        (l: Language) =>
          l.base === config.base &&
          l.code === "ja",
      ) ||
      !config.languages.content.some(
        (l: Language) => l.base === config.base,
      );

/**
 * The previous / next pager for the page at `route`;
 * `None` when the route is outside the reading order.
 */
export const pagerFor = (
  config: SiteConfig,
  base: SoftStr,
  route: SoftStr,
): Option<Html<never, "nav">> => {
  const order = readingOrder(config);
  const at = order.findIndex((e: Entry) =>
    samePath(base)(e.link, route),
  );
  const toLink = (e: Entry): DocPagerLink => ({
    title: e.title,
    href: href(base)(e.link),
  });
  const ja = japanese(config);
  return at < 0
    ? none()
    : mapOption(
        (): Html<never, "nav"> =>
          docPager({
            label: ja
              ? "前後のページ"
              : "Previous and next",
            previousLabel: ja
              ? "前へ"
              : "Previous",
            nextLabel: ja ? "次へ" : "Next",
            previous: mapOption(toLink)(
              fromNullable(order[at - 1]),
            ),
            next: mapOption(toLink)(
              fromNullable(order[at + 1]),
            ),
          }),
      )(fromNullable(order[at]));
};
