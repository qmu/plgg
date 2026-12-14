import { siteLanguage } from "plggpress/theme/siteLabels";
import {
  type Option,
  type SoftStr,
  fromNullable,
  mapOption,
  none,
  some,
  getOr,
} from "plgg";
import { type Html } from "plggpress/framework";
import {
  docPager,
  type DocPagerLink,
} from "plggstrap";
import {
  type SiteConfig,
  type Language,
  type SidebarItem,
  type SidebarGroup,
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
  kind: "doc" | "link";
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
              kind: getOr<"doc" | "link">("doc")(
                item.kind ?? none(),
              ),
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

type PagePager = Readonly<{
  previous: Option<Entry>;
  next: Option<Entry>;
}>;

export const pagerLinksFor = (
  config: SiteConfig,
  base: SoftStr,
  route: SoftStr,
): Option<PagePager> => {
  const order = readingOrder(config);
  const at = order.findIndex((e) =>
    samePath(base)(e.link, route),
  );
  const toLink = (e: Entry): Entry => ({
    ...e,
    link: href(base)(e.link),
  });
  return at < 0
    ? none()
    : some({
        previous: mapOption(toLink)(
          fromNullable(order[at - 1]),
        ),
        next: mapOption(toLink)(
          fromNullable(order[at + 1]),
        ),
      });
};

export const pagerFor = (
  config: SiteConfig,
  base: SoftStr,
  route: SoftStr,
): Option<Html<never, "nav">> => {
  const ja =
    getOr("ja")(
      mapOption(
        (language: Language) => language.code,
      )(siteLanguage(config)),
    ) === "ja";
  const toLink = (
    entry: Entry,
  ): DocPagerLink => ({
    title: entry.title,
    href: entry.link,
  });
  return mapOption(
    (pager: PagePager): Html<never, "nav"> =>
      docPager({
        label: ja
          ? "前後のページ"
          : "Previous and next",
        previousLabel: ja ? "前へ" : "Previous",
        nextLabel: ja ? "次へ" : "Next",
        previous: mapOption(toLink)(
          pager.previous,
        ),
        next: mapOption(toLink)(pager.next),
      }),
  )(pagerLinksFor(config, base, route));
};
