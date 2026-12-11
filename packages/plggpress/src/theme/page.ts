import {
  type SoftStr,
  type Option,
  some,
  none,
  fromNullable,
  matchOption,
  pipe,
  chainOption,
  getOr,
} from "plgg";
import {
  type Html,
  type Flow,
  div,
  header,
  nav,
  main_,
  a,
  p,
  span,
  input,
  label,
  slot,
  text,
  attr,
  class_,
} from "plggpress/framework";
import {
  column,
  strip,
  documentColumn,
  sidebarNavClass,
  shareClass,
  spanTwoClass,
  shellClass,
  shellMenuClass,
  shellBackdropClass,
  shellSideClass,
  shellHeadClass,
  shellTitleClass,
  shellBodyClass,
  shellBrand,
  shellPageClass,
  figurePageClass,
  figureBodyClass,
  shellNoteClass,
  shellCaptionClass,
  shellSideLinkClass,
  docFootClass,
  docClass,
  siteStripClass,
  siteSectionClass,
  siteFillClass,
  siteMainClass,
  siteDrawerNoteClass,
} from "plggstrap";
import {
  type SiteConfig,
  type Language,
  type SidebarGroup,
  type SidebarItem,
} from "plggpress/SiteConfig/model/SiteConfig";
import {
  chromeRail,
  sidebarFold,
  sidebarFoot,
  controlsInSidebar,
  mobileBar,
} from "plggpress/theme/navBar";
import { sidebarTree } from "plggpress/theme/sidebarTree";
import { pagerFor } from "plggpress/theme/pager";
import {
  href,
  samePath,
} from "plggpress/Href/usecase/href";

/**
 * THE COLUMN SHAPE every column of the strip shares: a
 * fixed-height head bar that names the column, and a body
 * that scrolls on its own beneath it. The sections column,
 * the drilled section and every page are the same thing.
 */
const colHead = (
  children: ReadonlyArray<Flow<never>>,
): Html<never> =>
  header(
    [class_("vp-col-head " + shellHeadClass)],
    children,
  );
const colTitle = (title: SoftStr): Flow<never> =>
  span(
    [class_("vp-col-title " + shellTitleClass)],
    [text(title)],
  );
const colBody = (
  children: ReadonlyArray<Flow<never>>,
): Html<never> =>
  div(
    [class_("vp-col-body " + shellBodyClass)],
    children,
  );

/**
 * The hidden checkbox the `☰` mobile-bar label toggles. A
 * sibling of the column strip and the backdrop (inside
 * `.vp-shell`) so {@link baseCss}'s general-sibling rules
 * can slide the off-canvas sections column in and dim the
 * backdrop with zero client JavaScript.
 */
const menuToggle = input(
  [
    class_("vp-menu-cb " + shellMenuClass),
    attr("type", "checkbox"),
    attr("id", "vp-menu-toggle"),
    attr("aria-hidden", "true"),
  ],
  [],
);

/**
 * The dimmed backdrop behind an open mobile drawer — a
 * `<label>` for the menu checkbox, so tapping it closes
 * the drawer (CSS-only). Hidden until the checkbox is
 * checked.
 */
const backdrop = label(
  [
    attr("for", "vp-menu-toggle"),
    class_("vp-backdrop " + shellBackdropClass),
    attr("aria-hidden", "true"),
  ],
  [],
);

/** The centred, muted copyright footer confined to the
 * content column, on every page. */
const siteFooter = (
  config: SiteConfig,
): Html<never, "div"> =>
  div(
    [
      class_("vp-footer " + docFootClass),
      attr("role", "contentinfo"),
    ],
    [
      p(
        [class_("vp-footer-text")],
        [
          text(
            "© " +
              matchOption<string, string>(
                () => config.title,
                (name: string) => name,
              )(config.copyright ?? none()),
          ),
        ],
      ),
    ],
  );

/**
 * The first descendant leaf link under a sidebar item
 * subtree — the target a section header links to so
 * selecting a section lands on its opening page. `None`
 * when the subtree carries no link at all.
 */
const firstLeafLink = (
  items: ReadonlyArray<SidebarItem>,
): Option<SoftStr> =>
  items.reduce<Option<SoftStr>>(
    (
      acc: Option<SoftStr>,
      item: SidebarItem,
    ): Option<SoftStr> =>
      matchOption<SoftStr, Option<SoftStr>>(
        () =>
          matchOption<SoftStr, Option<SoftStr>>(
            () => firstLeafLink(item.items),
            (link: SoftStr) => some(link),
          )(item.link),
        (found: SoftStr) => some(found),
      )(acc),
    none(),
  );

/**
 * Whether a group's subtree contains a leaf whose link
 * resolves to the active path — i.e. the reader is
 * currently inside this section.
 */
const groupHasActive = (
  group: SidebarGroup,
  activePath: SoftStr,
  base: SoftStr,
): boolean => {
  const sameAsActive = samePath(base);
  const anyItemActive = (
    item: SidebarItem,
  ): boolean =>
    matchOption<SoftStr, boolean>(
      () => false,
      (link: SoftStr) =>
        sameAsActive(link, activePath),
    )(item.link) ||
    item.items.some(anyItemActive);
  return group.items.some(anyItemActive);
};

/**
 * The top-level SECTIONS column (the strip's leftmost
 * `pm-col`): the wordmark home link and one entry per
 * sidebar group. Selecting a section navigates to its
 * opening page and — in the SSR strip — the active
 * section's own tree drills open as the column to the
 * right. Below lg this column becomes the CSS-only
 * off-canvas drawer.
 */
const numbered = (config: SiteConfig) =>
  config.sidebarStyle?.__tag === "Some" &&
  config.sidebarStyle.content === "numbered";
/**
 * Whether the sidebar is the whole tree in one column
 * (`tree`, or `numbered` — the same tree with its rows
 * counted) rather than sections that drill open beside it.
 */
const treed = (config: SiteConfig) =>
  !(
    config.sidebarStyle?.__tag === "Some" &&
    config.sidebarStyle.content === "plain"
  );

/**
 * The drawer label belongs to the language published at
 * this build's base, just like the language-switch prompt.
 * No configured label keeps the original plain wordmark.
 */
const homeLabelFor = (
  config: SiteConfig,
): Option<SoftStr> =>
  pipe(
    getOr<Option<ReadonlyArray<Language>>>(
      none(),
    )(fromNullable(config.languages)),
    chainOption(
      (languages: ReadonlyArray<Language>) =>
        fromNullable(
          languages.find((language) =>
            samePath("/")(
              language.base,
              config.base,
            ),
          ),
        ),
    ),
    chainOption((language: Language) =>
      getOr<Option<SoftStr>>(none())(
        fromNullable(language.homeLabel),
      ),
    ),
  );

const sectionsColumn = (
  config: SiteConfig,
  activePath: SoftStr,
  base: SoftStr,
  description?: Option<string>,
): Html<never> => {
  const hrefOf = href(config.base);
  const sameAsActive = samePath(config.base);
  const groupEntry = (
    group: SidebarGroup,
  ): Flow<never> => {
    const active = groupHasActive(
      group,
      activePath,
      base,
    );
    return matchOption<SoftStr, Flow<never>>(
      () =>
        span(
          [class_(sidebarNavClass.flat)],
          [text(group.text)],
        ),
      (link: SoftStr) =>
        a(
          active
            ? [
                attr("href", hrefOf(link)),
                attr("aria-current", "page"),
                class_(sidebarNavClass.link),
              ]
            : [
                attr("href", hrefOf(link)),
                class_(sidebarNavClass.link),
              ],
          [
            span(
              [class_(sidebarNavClass.label)],
              [text(group.text)],
            ),
          ],
        ),
    )(firstLeafLink(group.items));
  };
  return column(
    numbered(config)
      ? [
          "vp-sidebar",
          "vp-numbered",
          shellSideClass,
        ]
      : ["vp-sidebar", shellSideClass],
    [
      colHead([
        shellBrand(
          {
            fullLabel: config.title,
            homeLabel: homeLabelFor(config),
            home: hrefOf("/"),
            atHome: sameAsActive("/", activePath),
          },
          ["vp-wordmark"],
        ),
        ...(controlsInSidebar(config)
          ? [sidebarFold]
          : []),
      ]),
      ...(config.tagline?.__tag === "Some"
        ? [
            p(
              [
                class_(
                  "vp-tagline " +
                    shellCaptionClass,
                ),
              ],
              [text(config.tagline.content)],
            ),
          ]
        : []),
      ...(description?.__tag === "Some"
        ? [
            p(
              [
                class_(
                  "vp-drawer-description " +
                    siteDrawerNoteClass,
                ),
              ],
              [text(description.content)],
            ),
          ]
        : []),
      colBody([
        treed(config)
          ? sidebarTree(
              config.sidebar,
              activePath,
              base,
              !(
                config.sidebarGroups?.__tag ===
                  "Some" &&
                config.sidebarGroups.content ===
                  "open"
              ),
              numbered(config),
            )
          : nav(
              [
                class_(sidebarNavClass.nav),
                attr("aria-label", "Sections"),
              ],
              config.sidebar.map(groupEntry),
            ),
      ]),
      ...(config.footerLink?.__tag === "Some"
        ? [
            a(
              [
                class_(
                  "vp-footer-link " +
                    shellSideLinkClass,
                ),
                attr(
                  "href",
                  hrefOf(
                    config.footerLink.content
                      .link,
                  ),
                ),
              ],
              [
                text(
                  config.footerLink.content.text,
                ),
              ],
            ),
          ]
        : []),
      ...(controlsInSidebar(config)
        ? [sidebarFoot(config, activePath)]
        : []),
    ],
  );
};

/**
 * The DRILLED section column — the `pm-col` that opens to
 * the right of the sections column when the reader is
 * inside a section. It renders JUST the active group's
 * always-expanded {@link sidebarTree}, so the section's
 * pages read as an independent column. Absent (no extra
 * column) when the active path is in no group — home and
 * stray pages show the sections + content pair only, and
 * drilling into a section adds this column.
 */
const drilledColumn = (
  config: SiteConfig,
  activePath: SoftStr,
  base: SoftStr,
): ReadonlyArray<Html<never>> => {
  if (treed(config)) return [];
  return matchOption<
    SidebarGroup,
    ReadonlyArray<Html<never>>
  >(
    () => [],
    (active: SidebarGroup) => [
      column(
        ["vp-section", siteSectionClass],
        [
          colHead([colTitle(active.text)]),
          colBody([
            sidebarTree(
              [active],
              activePath,
              base,
            ),
          ]),
        ],
      ),
    ],
  )(
    fromNullable(
      config.sidebar.find(
        (group: SidebarGroup): boolean =>
          groupHasActive(group, activePath, base),
      ),
    ),
  );
};

/**
 * One document as the strip shows it: the route it came
 * from (the framework's placeable-column marker, so the
 * navigation runtime can compare the screen to the URL)
 * and its rendered body.
 */
export type PageColumn = Readonly<{
  sheet?: boolean;
  /** A home page's opening, set above its body. */
  hero?: Option<Html<never>>;
  description?: Option<string>;
  route: SoftStr;
  span: Option<SoftStr>;
  /** What the column's head bar calls it. */
  title: SoftStr;
  body: Html<never>;
}>;

/** Whether the site's pages share the width. */
const fills = (config: SiteConfig): boolean =>
  !(
    config.contentWidth?.__tag === "Some" &&
    config.contentWidth.content === "measure"
  );

/**
 * ONE document column. Every content column renders
 * IDENTICALLY whether it is the composition's first
 * column or its fifth — same wrapper, same footer, same
 * everything. That invariant is what lets the client
 * runtime fetch a route's own page and place its column
 * verbatim: a clicked column and a reloaded column are
 * the same markup, so the strip cannot drift from what
 * the URL says it is.
 */
const contentColumn = (
  config: SiteConfig,
  base: SoftStr,
  content: PageColumn,
): Html<never> =>
  documentColumn(
    content.route,
    content.span,
    // a sheet is one large figure: among pages that share
    // the width it takes two columns' worth
    content.sheet
      ? fills(config)
        ? [
            "vp-content",
            "vp-sheet",
            "vp-fill",
            siteFillClass,
            spanTwoClass,
            shellPageClass,
            figurePageClass,
          ]
        : [
            "vp-content",
            "vp-sheet",
            shellPageClass,
            figurePageClass,
          ]
      : fills(config)
        ? [
            "vp-content",
            "vp-fill",
            siteFillClass,
            shellPageClass,
          ]
        : ["vp-content", shellPageClass],
    [
      colHead([
        colTitle(content.title),
        ...(content.sheet &&
        content.description?.__tag === "Some"
          ? [
              span(
                [
                  class_(
                    "vp-description " +
                      shellNoteClass,
                  ),
                ],
                [
                  text(
                    content.description.content,
                  ),
                ],
              ),
            ]
          : []),
      ]),
      colBody([
        main_(
          [class_("vp-main " + siteMainClass)],
          [
            div(
              [
                class_(
                  content.sheet
                    ? "vp-sheet-body " +
                        figureBodyClass
                    : "vp-doc " + docClass,
                ),
              ],
              [
                ...(content.hero?.__tag === "Some"
                  ? [
                      slot(
                        [],
                        [content.hero.content],
                      ),
                    ]
                  : []),
                slot([], [content.body]),
                ...(content.sheet
                  ? []
                  : matchOption(
                      (): ReadonlyArray<
                        Html<never, "nav">
                      > => [],
                      (
                        h: Html<never, "nav">,
                      ): ReadonlyArray<
                        Html<never, "nav">
                      > => [h],
                    )(
                      pagerFor(
                        config,
                        base,
                        content.route,
                      ),
                    )),
              ],
            ),
            ...(content.sheet
              ? []
              : [siteFooter(config)]),
          ],
        ),
      ]),
    ],
  );

/**
 * The in-body PAGE LAYOUT — plggpress's column-oriented
 * horizontal strip, rendered through plggstrap's
 * {@link row}/{@link column} combinators (the `pm-row` /
 * `pm-col` skeleton the framework owns). Depth is expressed
 * by COLUMNS, never by consuming the viewport: the sections
 * column sits at the far left, the active section drills
 * open as a column to its right, then ONE `<main>` content
 * column per document in the COMPOSITION (each an opaque
 * `Html<never>` embedded through the typed {@link slot}, each
 * with its own {@link siteFooter}), and the chrome rail closes
 * the strip. `contents` is the composition the URL carried,
 * left to right: one entry is an ordinary page, several are
 * a strip a reader assembled by following links or was
 * handed as a link. As the strip grows the top bar/body width
 * stays fixed and the row scrolls horizontally beneath.
 * Below lg the rail hides, a sticky {@link mobileBar}
 * appears, and the sections column becomes a CSS-only
 * off-canvas drawer driven by the hidden {@link menuToggle}
 * checkbox. The palette is plggstrap's monochrome
 * `defaultTheme` throughout. Authored purely from the typed
 * flow/`slot` builders — no general-builder escape hatch.
 */
export const page = (
  config: SiteConfig,
  contents: ReadonlyArray<PageColumn>,
  activePath: SoftStr,
  base: SoftStr,
): Html<never> =>
  slot(
    [class_("vp-shell " + shellClass)],
    [
      menuToggle,
      // The home page carries the sections column too
      // (qmu.co.jp renders its landing page through the
      // same strip): with no top nav, the sections column
      // is the ONLY way to reach articles, so a sidebar-
      // less home is a navigation dead-end. The `☰` drawer
      // is enabled on every page for the same reason.
      mobileBar(
        config,
        activePath,
        true,
        contents[0]?.sheet
          ? contents[0].title
          : config.title,
        contents[0]?.sheet &&
          contents[0].description?.__tag ===
            "Some"
          ? contents[0].description.content
          : undefined,
      ),
      backdrop,
      strip(
        fills(config)
          ? ["vp-app", siteStripClass, shareClass]
          : ["vp-app", siteStripClass],
        [
          sectionsColumn(
            config,
            activePath,
            base,
            contents[0]?.description,
          ),
          ...drilledColumn(
            config,
            activePath,
            base,
          ),
          ...contents.map(
            (content: PageColumn): Html<never> =>
              contentColumn(
                config,
                base,
                content,
              ),
          ),
          ...(controlsInSidebar(config)
            ? []
            : [chromeRail(config)]),
        ],
      ),
    ],
  );
