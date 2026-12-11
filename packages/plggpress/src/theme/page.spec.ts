import {
  test,
  check,
  all,
  toBe,
  toContain,
  not,
  okThen,
} from "plgg-test";
import {
  sidebarNavClass,
  languageMenuClass,
  shellBrandClass,
  shellBrandFullClass,
  shellBrandHomeClass,
  shellBarBrandClass,
} from "plggstrap";
import {
  some,
  none,
  getOr,
  fromNullable,
} from "plgg";
import {
  type Html,
  div,
  text,
  renderToString,
} from "plggpress/framework";
import {
  style_,
  p,
} from "plggpress/framework/style";
import {
  type MarkdownDoc,
  frontmatter,
} from "plggpress/framework";
import {
  cssPrefix,
  rowClass,
  colClass,
  stripAttr,
  columnAttr,
} from "plggstrap";
import {
  type SiteConfig,
  asSiteConfig,
  defineSite,
} from "plggpress/SiteConfig/model/SiteConfig";
import { shell } from "plggpress/theme/shell";
import { page } from "plggpress/theme/page";

const config: SiteConfig = {
  title: "plgg Guide",
  description: "The plgg static guide",
  base: "/plgg/",
  nav: [
    { text: "Guide", link: "/getting-started" },
  ],
  sidebar: [
    {
      text: "Guide",
      items: [
        {
          text: "Getting Started",
          link: some("/getting-started"),
          items: [],
        },
        {
          text: "Concepts",
          link: some("/concepts/"),
          items: [],
        },
      ],
    },
  ],
  // the drill-in sections column, not the default tree
  sidebarStyle: some("plain"),
  controls: some("rail"),
  contentWidth: some("measure"),
  social: [],
  dev: { allowedHosts: [] },
  models: none(),
  rawHtml: none(),
  slugger: none(),
  srcExclude: none(),
  linkIgnore: none(),
  theme: none(),
};

const content: Html<never, "div"> = div<never>(
  [style_(p(3))],
  [text("Article content here")],
);

const activePath = "/getting-started";

// A normal content page: navBar + sidebarTree + body.
const contentDoc: MarkdownDoc = {
  frontmatter: frontmatter(none()),
  firstHeading: some("Getting Started"),
  body: content,
  links: [],
  slugs: [],
  headings: [],
};

// The landing page: ordinary prose through the same
// shell (qmu.co.jp's model) — no hero variant exists.
const homeDoc: MarkdownDoc = {
  frontmatter: frontmatter(none()),
  firstHeading: none(),
  body: content,
  links: [],
  slugs: [],
  headings: [],
};

const localizedLanguages = [
  {
    label: "日本語",
    base: "/",
    prompt: "表示言語を選ぶ",
    code: "ja",
    homeLabel: "ホーム",
  },
  {
    label: "English",
    base: "/en/",
    prompt: "Select language",
    code: "en",
    homeLabel: "Home",
  },
];

const renderPage = (
  site: SiteConfig,
  route: string,
): string =>
  renderToString(
    page(
      site,
      [
        {
          route,
          span: none(),
          title: "",
          body: content,
        },
      ],
      route,
      site.base,
    ),
  );

test("host-served sidebar links use plggstrap rows and mark the active route in each language", () =>
  all(
    ["/", "/en/"].flatMap((base) =>
      ["plain", "tree", "numbered"].flatMap(
        (style) =>
          [
            "/about",
            "/contact/",
            "/elsewhere",
          ].map((route) =>
            check(
              asSiteConfig({
                title: "Company",
                description: "Company site",
                base,
                nav: [],
                social: [],
                dev: { allowedHosts: [] },
                sidebarStyle: style,
                sidebarGroups: "toggle",
                sidebar: [
                  {
                    text: "Information",
                    items: [
                      {
                        text:
                          base === "/"
                            ? "会社概要"
                            : "About",
                        link: "/about",
                        kind: "link",
                        items: [],
                      },
                      {
                        text:
                          base === "/"
                            ? "お問い合わせ"
                            : "Contact",
                        link: "/contact",
                        kind: "link",
                        items: [],
                      },
                    ],
                  },
                ],
              }),
              okThen((site) => {
                // Plain mode also marks the section's opening
                // link. Inspect the page rows in its drilled
                // tree rather than that section selection.
                const html = getOr("")(
                  fromNullable(
                    renderPage(site, route).match(
                      /<nav[^>]*aria-label="Sidebar navigation"[^>]*>[\s\S]*?<\/nav>/,
                    )?.[0],
                  ),
                );
                return all(
                  ["about", "contact"].map(
                    (name) => {
                      const active =
                        route === "/" + name ||
                        route ===
                          "/" + name + "/";
                      const row = `href="${base}${name}" aria-current="page" class="${sidebarNavClass.link}"`;
                      return check(
                        html,
                        active
                          ? toContain(row)
                          : not(toContain(row)),
                      );
                    },
                  ),
                );
              }),
            ),
          ),
      ),
    ),
  ));

test("decoded language labels follow the site base on home and article pages", () =>
  all(
    ["/", "/en/", "/en"].flatMap((base) =>
      ["/", activePath].map((route) =>
        check(
          defineSite({
            title: "Acme & <Co>",
            description: "Guide",
            base,
            nav: [],
            sidebar: [],
            social: [],
            dev: { allowedHosts: [] },
            languages: localizedLanguages,
          }),
          okThen((site) => {
            const html = renderPage(site, route);
            const home =
              base === "/" ? "/" : "/en/";
            const current =
              route === "/"
                ? ' aria-current="page"'
                : "";
            const label =
              base === "/" ? "ホーム" : "Home";
            return all([
              check(
                html,
                toContain(
                  `<a href="${home}"${current} class="vp-wordmark ${shellBrandClass}"><span class="${shellBrandFullClass}">Acme &amp; &lt;Co&gt;</span><span class="${shellBrandHomeClass}">${label}</span></a>`,
                ),
              ),
              check(
                html,
                toContain(
                  `${shellBarBrandClass}">Acme &amp; &lt;Co&gt;</a>`,
                ),
              ),
              check(
                html.split(
                  `class="${shellBrandHomeClass}"`,
                ).length,
                toBe(2),
              ),
            ]);
          }),
        ),
      ),
    ),
  ));

test("no matching home label preserves the exact plain wordmark", () =>
  all(
    [
      config,
      { ...config, languages: none() },
      { ...config, languages: some([]) },
      {
        ...config,
        languages: some([
          {
            label: "English",
            base: "/plgg/",
            prompt: "Language",
            code: "en",
          },
        ]),
      },
      {
        ...config,
        languages: some([
          {
            label: "English",
            base: "/plgg/",
            prompt: "Language",
            code: "en",
            homeLabel: none(),
          },
        ]),
      },
      {
        ...config,
        languages: some([
          {
            label: "English",
            base: "/elsewhere/",
            prompt: "Language",
            code: "en",
            homeLabel: some("Home"),
          },
        ]),
      },
    ].flatMap((site) =>
      ["/", activePath].map((route) => {
        const html = renderPage(site, route);
        const current =
          route === "/"
            ? ' aria-current="page"'
            : "";
        return all([
          check(
            html,
            toContain(
              `<a href="/plgg/"${current} class="vp-wordmark ${shellBrandClass}">plgg Guide</a>`,
            ),
          ),
          check(
            html,
            not(toContain(shellBrandHomeClass)),
          ),
          check(
            html,
            not(toContain(shellBrandFullClass)),
          ),
        ]);
      }),
    ),
  ));

test("a single language can supply an escaped drawer label without a language switch", () => {
  const html = renderPage(
    {
      ...config,
      languages: some([
        {
          label: "English",
          base: "/plgg",
          prompt: "Language",
          code: "en",
          homeLabel: some("<Home> & start"),
        },
      ]),
    },
    activePath,
  );
  return all([
    check(
      html,
      toContain(
        `<span class="${shellBrandHomeClass}">&lt;Home&gt; &amp; start</span>`,
      ),
    ),
    check(
      html,
      not(
        toContain(`class="${languageMenuClass}"`),
      ),
    ),
  ]);
});

// The page layout composed exactly the way the build
// pipeline wires it: page() → shell().
const rendered = renderToString(
  shell(
    config,
    contentDoc,
    page(
      config,
      [
        {
          route: activePath,
          span: none(),
          title: "",
          body: content,
        },
      ],
      activePath,
      config.base,
    ),
  ),
);

const renderedHome = renderToString(
  shell(
    config,
    homeDoc,
    page(
      config,
      [
        {
          route: "/",
          span: none(),
          title: "",
          body: content,
        },
      ],
      "/",
      config.base,
    ),
  ),
);

test("composes nav, sidebar and content inside the shell document", () =>
  all([
    check(
      rendered.slice(0, 21),
      toContain("<!doctype html><html>"),
    ),
    check(rendered, toContain("<nav")),
    check(
      rendered,
      toContain("Article content here"),
    ),
    check(
      rendered,
      toContain("<title>Getting Started</title>"),
    ),
  ]));

test("includes the sidebar with always-open section headers and an active-marked link", () =>
  all([
    check(
      rendered,
      toContain(
        'aria-label="Sidebar navigation"',
      ),
    ),
    // top-level sections are always-open headers (no
    // collapse), so the group is a .pm-nav-group-title,
    // not a <details>/<summary>
    check(
      rendered,
      toContain(
        'class="' +
          sidebarNavClass.groupTitle +
          '"',
      ),
    ),
    check(
      rendered,
      toContain('aria-current="page"'),
    ),
    check(rendered, not(toContain("<script"))),
  ]));

test("base-prefixes both nav and sidebar links", () =>
  all([
    check(
      rendered,
      toContain('href="/plgg/getting-started"'),
    ),
    check(
      rendered,
      toContain('href="/plgg/concepts/"'),
    ),
  ]));

test("the landing page is ordinary prose WITH the sections column (qmu model)", () =>
  all([
    check(
      renderedHome,
      toContain("Article content here"),
    ),
    // with no top nav, the sections column is the only
    // path to articles — the home page must carry it
    check(
      renderedHome,
      toContain('aria-label="Sections"'),
    ),
    // the SAME .vp-doc prose column as every article —
    // no hero variant exists
    check(
      renderedHome,
      toContain('class="vp-doc '),
    ),
    // the wordmark marks the home route current
    check(
      renderedHome,
      toContain('aria-current="page"'),
    ),
    // the tree is always-expanded (no disclosure widget)
    check(
      renderedHome,
      not(toContain("<details")),
    ),
  ]));

// The count of plggstrap column tracks in a rendered page.
const columnCount = (rendered: string): number =>
  rendered.split(`class="${colClass}`).length - 1;

// Extract a --pm-* scheme value from the emitted <style>.
const schemeValueOf = (
  html: string,
  token: string,
): string => {
  const needle = `--${cssPrefix}-${token}:`;
  const at = html.indexOf(needle);
  return at < 0
    ? ""
    : (
        html
          .slice(at + needle.length)
          .split(";")[0] ?? ""
      ).trim();
};

// Whether a 6-digit #RRGGBB hex is grayscale (R==G==B).
const isGrayscaleHex = (hex: string): boolean => {
  const body = hex.replace("#", "");
  return (
    body.length === 6 &&
    body.slice(0, 2) === body.slice(2, 4) &&
    body.slice(2, 4) === body.slice(4, 6)
  );
};

test("renders the plggstrap column strip, named by import", () =>
  all([
    // the strip is the framework's own row skeleton…
    check(
      rendered,
      toContain(`class="${rowClass}`),
    ),
    // …carrying the qmu shell hook…
    check(rendered, toContain("vp-app")),
    // …with the framework's column tracks…
    check(
      rendered,
      toContain(`class="${colClass}`),
    ),
    // …and the markers its navigation runtime steers by
    check(rendered, toContain(stripAttr)),
    check(rendered, toContain(columnAttr)),
  ]));

test("drilling into a section adds a column to the strip", () =>
  all([
    // home is in no section: the sections column + the
    // content column, no drilled column
    check(columnCount(renderedHome), toBe(2)),
    // an in-section page drills the active section open as
    // an extra column to the right — depth is a COLUMN
    check(columnCount(rendered), toBe(3)),
    // and the drilled column carries the section's tree
    check(
      rendered,
      toContain(
        'aria-label="Sidebar navigation"',
      ),
    ),
  ]));

// A composition of three documents, rendered through the
// same layout — the case the URL's `c` parameter decodes
// into.
const renderedComposition = renderToString(
  shell(
    config,
    contentDoc,
    page(
      config,
      [
        {
          route: activePath,
          span: none(),
          title: "",
          body: content,
        },
        {
          route: "/a/",
          span: none(),
          title: "",
          body: content,
        },
        {
          route: "/b/",
          span: none(),
          title: "",
          body: content,
        },
      ],
      activePath,
      config.base,
    ),
  ),
);

test("the strip carries ONE content column per composition entry", () =>
  all([
    // the same page, composed with two more documents to
    // its right: the count follows the composition, and
    // the chrome around it does not move
    check(
      columnCount(renderedComposition) -
        columnCount(rendered),
      toBe(2),
    ),
    // every column is a real content column, footer and all
    check(
      renderedComposition.split('class="vp-doc ')
        .length - 1,
      toBe(3),
    ),
    // and the head still decides what the page claims to be
    check(
      renderedComposition,
      toContain("<title>Getting Started</title>"),
    ),
  ]));

test("the content column's width is invariant as depth grows (fixed-width, horizontal-scroll strip)", () =>
  all([
    // the content column is the same fixed-width vp-content
    // track whether or not a section column precedes it —
    // depth spends horizontal scroll, not the body width
    check(rendered, toContain("vp-content")),
    check(renderedHome, toContain("vp-content")),
    // the strip scrolls horizontally rather than shrinking
    // the body: the mechanism that keeps the width invariant
    check(rendered, toContain("overflow-x:auto")),
  ]));

test("the strip palette is monochrome (grayscale scheme tokens)", () => {
  const primary = schemeValueOf(
    rendered,
    "primary-base",
  );
  const surface = schemeValueOf(
    rendered,
    "surface",
  );
  return all([
    // both scheme tokens are present…
    check(primary.startsWith("#"), toBe(true)),
    check(surface.startsWith("#"), toBe(true)),
    // …and grayscale: R == G == B in the 6-digit hex
    check(isGrayscaleHex(primary), toBe(true)),
    check(isGrayscaleHex(surface), toBe(true)),
  ]);
});

test("the sections column carries navigation ONLY", () =>
  all([
    // the social links moved to the chrome group; nothing
    // chrome-like is left beside the nav tree
    check(
      rendered,
      not(toContain("vp-sidebar-social")),
    ),
    // the sections column is still there, and still the
    // way to reach an article
    check(
      rendered,
      toContain('aria-label="Sections"'),
    ),
    // and the chrome group still holds the controls
    check(
      rendered,
      toContain("vp-rail-controls"),
    ),
  ]));
