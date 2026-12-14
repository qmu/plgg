import {
  shellBarClass,
  shellBarBrandClass,
  shellMenuButtonClass,
  shellFoldClass,
  shellFootClass,
  shellMinAttr,
  shellRailClass,
  shellRailGroupClass,
  chromeLinksClass,
  chromeLinkClass,
  chromeLinkLabelClass,
  brandMark,
  siteBarHomeClass,
  siteBarNoteClass,
  languageMenu,
  connectorMenu,
} from "plggstrap";
import { type SoftStr } from "plgg";
import {
  type Html,
  type Flow,
  type Attribute,
  header,
  div,
  a,
  span,
  button,
  label,
  text,
  attr,
  class_,
} from "plggpress/framework";
import { staticThemeToggle } from "plggpress/themeSupport/styleEntry";
import {
  type Language,
  type McpServer,
  type SiteConfig,
  type SocialLink,
} from "plggpress/SiteConfig/model/SiteConfig";
import {
  href,
  samePath,
} from "plggpress/Href/usecase/href";

/**
 * The appearance toggle is plggstrap's
 * {@link staticThemeToggle} — the SSG-capable variant that
 * renders BOTH sun/moon icons (CSS picks one on
 * `html.dark`, since the build cannot know the visitor's
 * scheme) on the framework-owned `themeToggleClass`, styled
 * by plggstrap's `themeToggleCss` and wired to flip +
 * persist by the appearance body script. Shared by the
 * far-right chrome rail (lg+) and the mobile bar (below lg)
 * so both breakpoints can toggle the theme; the body script
 * binds EVERY `.pm-theme-toggle`. (plggstrap's runtime,
 * `Msg`-based `themeToggle` sibling is for TEA apps, not
 * this static site.)
 */

/** The name of a social link: its aria-label, and its
 * visible words when plggstrap has no mark for it. */
const socialName = (icon: SoftStr): SoftStr =>
  icon === "github" ? "GitHub" : icon;

/** One external, labelled social link. */
const socialLink = (
  item: SocialLink,
): Html<never, "a"> =>
  a(
    [
      attr("href", item.link),
      attr("target", "_blank"),
      attr("rel", "noopener noreferrer"),
      attr("aria-label", socialName(item.icon)),
      class_("vp-social " + chromeLinkClass),
    ],
    [
      item.icon === "github"
        ? brandMark("github")
        : span(
            [
              class_(
                "vp-social-label " +
                  chromeLinkLabelClass,
              ),
            ],
            [text(socialName(item.icon))],
          ),
    ],
  );

/**
 * The site's social links in a wrapper the given class
 * shows/hides per breakpoint — the rail carries them on
 * lg+, the sidebar drawer below lg — so GitHub stays
 * reachable when the rail is hidden.
 */
export const socialLinks = (
  config: SiteConfig,
  wrapClass: SoftStr,
): Html<never, "div"> =>
  div(
    [class_(wrapClass + " " + chromeLinksClass)],
    config.social.map(socialLink),
  );

/**
 * The far-RIGHT CHROME RAIL (lg+ only, qmu DocsLayout): a
 * 48px column carrying the appearance toggle and the social
 * links, grouped at the TOP — every control the site offers
 * is in one place, at one corner, so a reader never has to
 * learn where a given affordance was put. Carries NO
 * navigation and no wordmark: the nav tree and the home
 * link live in the sections column at the other end of the
 * strip. Hidden below lg (its controls move to the mobile
 * bar).
 */
export const chromeRail = (
  config: SiteConfig,
): Html<never, "div"> =>
  div(
    [class_("vp-rail " + shellRailClass)],
    [
      div(
        [
          class_(
            "vp-rail-controls " +
              shellRailGroupClass,
          ),
        ],
        [
          ...connectorSwitch(config, "down"),
          staticThemeToggle,
          socialLinks(config, "vp-rail-social"),
        ],
      ),
    ],
  );

/**
 * The class of the control that folds the sidebar, and
 * the attribute it sets on `<html>` — the framework's own
 * folded-shell state, so the kit's rules answer it. Named once: the page, the
 * stylesheet and the wiring script all read them here.
 */
export const sidebarFoldClass: SoftStr =
  "vp-fold-btn";
export const sidebarMinAttr: SoftStr =
  shellMinAttr;

/**
 * The control that folds the sidebar to a narrow strip and
 * back (`controls: "sidebar"`), at the right of the
 * sidebar's head. A real `<button>` the wiring script
 * binds; with no script it does nothing and the sidebar
 * simply stays open. lg+ only — below lg the sidebar is
 * the drawer, which has its own control.
 */
export const sidebarFold: Html<never, "button"> =
  button(
    [
      attr("type", "button"),
      class_(
        sidebarFoldClass + " " + shellFoldClass,
      ),
      attr("aria-label", "Fold the sidebar"),
      attr("aria-expanded", "true"),
    ],
    [span([class_("vp-fold-icon")], [])],
  );

const trimEnd = (path: SoftStr): SoftStr =>
  path.endsWith("/") ? path.slice(0, -1) : path;

/**
 * The language switch for the page at `activePath` (a
 * route inside the site, without its base): one option
 * per configured language, each pointing at the same
 * route under that language's base. Nothing when the
 * site names fewer than two languages.
 */
export const languageSwitch = (
  config: SiteConfig,
  activePath: SoftStr,
  opens: "up" | "down",
): ReadonlyArray<Html<never, "details">> => {
  const languages: ReadonlyArray<Language> =
    config.languages?.__tag === "Some"
      ? config.languages.content
      : [];
  const current = languages.find(
    (l: Language): boolean =>
      trimEnd(l.base) === trimEnd(config.base),
  );
  return languages.length < 2
    ? []
    : [
        languageMenu({
          label: current
            ? current.prompt
            : "Language",
          opens,
          options: languages.map(
            (l: Language) => ({
              label: l.label,
              href:
                trimEnd(l.base) +
                (activePath.startsWith("/")
                  ? activePath
                  : "/" + activePath),
              current: l === current,
            }),
          ),
        }),
      ];
};

/** Whether the page being built is read in Japanese. */
const readInJapanese = (
  config: SiteConfig,
): boolean => {
  const languages: ReadonlyArray<Language> =
    config.languages?.__tag === "Some"
      ? config.languages.content
      : [];
  const current = languages.find(
    (l: Language): boolean =>
      trimEnd(l.base) === trimEnd(config.base),
  );
  return current ? current.code === "ja" : false;
};

const connectorFor = (
  server: McpServer,
  ja: boolean,
  opens: "up" | "down",
): Html<never, "details"> =>
  connectorMenu({
    label: ja
      ? "MCP サーバーに接続"
      : "Connect to the MCP server",
    heading: ja ? "MCP サーバー" : "MCP server",
    lead: ja
      ? "このサイトのページを AI エージェントから検索・参照できます（匿名・読み取り専用）。"
      : "Agents can search and read this site's pages (anonymous, read-only).",
    opens,
    copyLabel: ja ? "コピー" : "Copy",
    copied: ja
      ? "クリップボードにコピーしました"
      : "Copied to the clipboard",
    fields: [
      // the display name a person types for a claude.ai
      // or Claude Desktop custom connector
      ...(server.title?.__tag === "Some"
        ? [
            {
              label: ja ? "名前" : "Name",
              value: server.title.content,
            },
          ]
        : []),
      {
        label: ja ? "エンドポイント" : "Endpoint",
        value: server.endpoint,
      },
      {
        label: "Claude Code",
        value:
          "claude mcp add --transport http " +
          server.name +
          " " +
          server.endpoint,
      },
    ],
    // where each service adds a custom connector
    links: [
      {
        label: ja
          ? "Claude（個人）のコネクタ設定を開く"
          : "Open Claude connector settings",
        href: "https://claude.ai/settings/connectors?modal=add-custom-connector",
      },
      {
        label: ja
          ? "Claude Team / Enterprise の組織のコネクタ設定を開く"
          : "Open Claude Team / Enterprise organization connectors",
        href: "https://claude.ai/admin-settings/connectors?modal=add-custom-connector",
      },
    ],
  });

/**
 * The plug that shows how to connect to the site's MCP
 * server, when the config names one; nothing otherwise.
 */
export const connectorSwitch = (
  config: SiteConfig,
  opens: "up" | "down",
): ReadonlyArray<Html<never, "details">> =>
  config.mcp?.__tag === "Some"
    ? [
        connectorFor(
          config.mcp.content,
          readInJapanese(config),
          opens,
        ),
      ]
    : [];

/**
 * The foot of the sidebar for the same site: the
 * language switch, the appearance toggle and the social
 * links, in one row at the bottom of the column.
 */
export const sidebarFoot = (
  config: SiteConfig,
  activePath: SoftStr,
): Html<never, "div"> =>
  div(
    [class_("vp-sidebar-foot " + shellFootClass)],
    [
      ...languageSwitch(config, activePath, "up"),
      ...connectorSwitch(config, "up"),
      staticThemeToggle,
      socialLinks(config, "vp-foot-social"),
    ],
  );

/** Whether the site keeps its controls in the sidebar. */
export const controlsInSidebar = (
  config: SiteConfig,
): boolean =>
  !(
    config.controls?.__tag === "Some" &&
    config.controls.content === "rail"
  );

/**
 * The sticky MOBILE BAR (below lg only): the `☰` menu
 * button (a label targeting the layout's hidden
 * `#vp-menu-toggle` checkbox — the CSS-only drawer), the
 * wordmark home link (marked current on the home page),
 * and the appearance toggle. `showMenu` is false on pages
 * with no sidebar (home, 404), so the button opens no
 * empty drawer. Hidden on lg+ (the sidebar is permanent
 * and the chrome lives in the rail). Returns a `<header>`
 * banner, not a nav landmark — navigation is the sidebar.
 */
export const mobileBar = (
  config: SiteConfig,
  activePath: SoftStr,
  showMenu: boolean,
  title = config.title,
  description?: string,
): Html<never, "header"> => {
  const hrefOf = href(config.base);
  const sameAsActive = samePath(config.base);
  const homeAttrs: ReadonlyArray<
    Attribute<never>
  > = sameAsActive("/", activePath)
    ? [
        attr("href", hrefOf("/")),
        attr("aria-current", "page"),
        class_(
          "vp-mobilebar-home " +
            siteBarHomeClass +
            " " +
            shellBarBrandClass,
        ),
      ]
    : [
        attr("href", hrefOf("/")),
        class_(
          "vp-mobilebar-home " +
            siteBarHomeClass +
            " " +
            shellBarBrandClass,
        ),
      ];
  const menuBtn: ReadonlyArray<Flow<never>> =
    showMenu
      ? [
          label(
            [
              attr("for", "vp-menu-toggle"),
              class_(
                "vp-menu-btn " +
                  shellMenuButtonClass,
              ),
              attr("aria-label", "Toggle menu"),
              attr("role", "button"),
            ],
            [],
          ),
        ]
      : [];
  return header(
    [class_("vp-mobilebar " + shellBarClass)],
    [
      ...menuBtn,
      a(homeAttrs, [
        text(title),
        ...(description
          ? [
              span(
                [
                  class_(
                    "vp-mobile-description " +
                      siteBarNoteClass,
                  ),
                ],
                [span([], [text(description)])],
              ),
            ]
          : []),
      ]),
      // below lg the rail is hidden, so the mobile bar —
      // not the sections drawer — carries the same control
      // group. The sections column stays navigation only,
      // at every breakpoint.
      socialLinks(config, "vp-mobilebar-social"),
      ...languageSwitch(
        config,
        activePath,
        "down",
      ),
      ...connectorSwitch(config, "down"),
      staticThemeToggle,
    ],
  );
};
