import {
  partnersMeta,
  embeddersMeta,
  siteBodyClass,
  siteStripClass,
} from "plggstrap";
import {
  test,
  check,
  all,
  toBe,
  toContain,
  not,
} from "plgg-test";
import { some, none } from "plgg";
import { type YamlMap, yStr } from "plgg-md";
import {
  type Html,
  div,
  text,
  collectCss,
  renderToString,
} from "plggpress/framework";
import {
  style_,
  p,
} from "plggpress/framework/style";
import { frontmatter } from "plggpress/framework";
import { type MarkdownDoc } from "plggpress/framework";
import { cssPrefix } from "plggstrap";
import { themeToggleClass } from "plggpress/themeSupport/styleEntry";
import { type SiteConfig } from "plggpress/SiteConfig/model/SiteConfig";
import { shell } from "plggpress/theme/shell";
import { baseCss } from "plggpress/theme/baseCss";
import {
  themeToggleCss,
  schemeCss,
  metricCss,
  reducedMotionCss,
  defaultTheme,
} from "plggpress/themeSupport/styleEntry";

// A pre-rendered Markdown body fixture carrying one
// atomic `css()` rule, so `collectCss` yields a known
// non-empty atomic-utility sheet (`.cHASH{padding:…}`)
// with no `<`/`>`/`&` to survive SSR escaping intact.
const bodyFixture: Html<never> = div<never>(
  [style_(p(3))],
  [text("Hello body")],
);

const config: SiteConfig = {
  title: "plgg Guide",
  description: "The plgg static guide",
  base: "/plgg/",
  nav: [],
  sidebar: [],
  social: [],
  dev: { allowedHosts: [] },
  models: none(),
  rawHtml: none(),
  slugger: none(),
  srcExclude: none(),
  linkIgnore: none(),
  theme: none(),
};

// A normal page: its first H1 drives the `<title>`.
const pageDoc: MarkdownDoc = {
  frontmatter: frontmatter(none()),
  firstHeading: some("Getting Started"),
  body: bodyFixture,
  links: [],
  slugs: [],
  headings: [],
};

// The home page: no H1, so `<title>` falls back to the
// site title.
const homeDoc: MarkdownDoc = {
  frontmatter: frontmatter(
    some<YamlMap>([["layout", yStr("home")]]),
  ),
  firstHeading: none(),
  body: bodyFixture,
  links: [],
  slugs: [],
  headings: [],
};

const rendered = renderToString(
  shell(config, pageDoc, bodyFixture),
);

test("emits a leading doctype + complete <html> document", () =>
  all([
    check(
      rendered.slice(0, 21),
      toBe("<!doctype html><html>"),
    ),
    check(rendered, toContain("<head>")),
    check(rendered, toContain("</head>")),
    // the root carries the `vp` scope class
    check(
      rendered,
      toContain(
        `<body class="vp ${siteBodyClass}">`,
      ),
    ),
    check(
      rendered.slice(-14),
      toBe("</body></html>"),
    ),
  ]));

test("the root declares the language whose base is the site's", () =>
  check(
    renderToString(
      shell(
        {
          ...config,
          languages: some([
            {
              label: "日本語",
              base: "/",
              prompt: "表示言語を選ぶ",
              code: "ja",
            },
            {
              label: "English",
              base: "/plgg/",
              prompt: "Select language",
              code: "en",
            },
          ]),
        },
        pageDoc,
        bodyFixture,
      ),
    ).slice(0, 31),
    toBe('<!doctype html><html lang="en">'),
  ));

test("wraps the pre-rendered body in a slot <div> under the site body", () =>
  all([
    // the opaque body rides into the typed shell through
    // the slot <div>, directly inside the site body
    // (page.ts owns any <main>, the shell adds none)
    check(
      rendered,
      toContain(
        `<body class="vp ${siteBodyClass}"><div`,
      ),
    ),
    check(rendered, not(toContain("<main"))),
    check(
      rendered,
      toContain("Hello body</div></div></body>"),
    ),
  ]));

test("composes plggstrap framework blocks ahead of baseCss, then the body's collected CSS", () => {
  const sheet = collectCss(bodyFixture);
  return all([
    // the fixture really contributes an atomic rule
    check(sheet, toContain("padding")),
    // plggstrap's scheme properties lead (so every later
    // var(--pm-*) resolves): the light :root + dark override
    // (the scheme block names its colour scheme, then emits
    // tokens in `colors` order, opening on --pm-primary-base), and a neutral surface
    // definition is present
    check(
      rendered,
      toContain(
        `:root{color-scheme:light;--${cssPrefix}-primary-base:`,
      ),
    ),
    check(
      rendered,
      toContain(
        `html.dark{color-scheme:dark;--${cssPrefix}-primary-base:`,
      ),
    ),
    check(
      rendered,
      toContain(`--${cssPrefix}-surface:`),
    ),
    // the appearance-toggle chrome block is composed in
    check(
      rendered,
      toContain(`.${themeToggleClass}{`),
    ),
    // then the bespoke layout sheet (a stable baseCss marker)
    check(
      rendered,
      toContain(`.${siteStripClass}{`),
    ),
    // and the body's atomic CSS closes the single
    // <style> block, byte-for-byte
    check(
      rendered,
      toContain(`${sheet}</style>`),
    ),
  ]);
});

test("the composed stylesheet is escape-safe (no <, >, & reach the SSR text node)", () => {
  // Rebuild the framework+bespoke payload exactly as shell
  // composes it (collectCss is escape-safe by construction).
  // A single unescaped < / > / & here would be silently
  // mangled by the text escaper, so it must be absent from
  // the input — the byte-for-byte survival contract.
  const composed =
    schemeCss(defaultTheme) +
    metricCss(defaultTheme) +
    reducedMotionCss +
    themeToggleCss +
    baseCss(defaultTheme);
  return all([
    check(composed, not(toContain("<"))),
    check(composed, not(toContain(">"))),
    check(composed, not(toContain("&"))),
    // no child combinator crept into the emitted selectors
    check(
      collectCss(bodyFixture),
      not(toContain(">")),
    ),
  ]);
});

test("derives <title> from firstHeading when present", () =>
  check(
    rendered,
    toContain("<title>Getting Started</title>"),
  ));

test("falls back to config.title when firstHeading is None", () =>
  check(
    renderToString(
      shell(config, homeDoc, bodyFixture),
    ),
    toContain("<title>plgg Guide</title>"),
  ));

test("the canonical <link> names the page's own address; the only external stylesheet is the type", () =>
  all([
    // a routed page names itself, under the deploy base,
    // root-relative when no site url is configured
    check(
      renderToString(
        shell(
          config,
          {
            ...pageDoc,
            route: "/guide/getting-started/",
          },
          bodyFixture,
        ),
      ),
      toContain(
        '<link rel="canonical" href="/plgg/guide/getting-started/" />',
      ),
    ),
    // with a site url it is absolute, and a route
    // without a trailing slash gets the one the host
    // serves it at
    check(
      renderToString(
        shell(
          {
            ...config,
            url: some("https://docs.example.com"),
          },
          { ...pageDoc, route: "/api/data" },
          bodyFixture,
        ),
      ),
      toContain(
        '<link rel="canonical" href="https://docs.example.com/plgg/api/data/" />',
      ),
    ),
    // a document with no route (the 404) names none,
    // rather than pointing every such page at the home,
    // and asks to be left out of the index instead
    check(
      rendered.includes('rel="canonical"'),
      toBe(false),
    ),
    check(
      rendered,
      toContain(
        '<meta name="robots" content="noindex" />',
      ),
    ),
    // the theme is inlined; the one stylesheet link is
    // the house face (Inter + Noto Sans JP)
    check(
      rendered,
      toContain(
        'rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter',
      ),
    ),
  ]));

test("joined meta preserves site order and keeps widgets out of partners", () => {
  const html = renderToString(
    shell(
      {
        ...config,
        partners: some([
          "https://b.test",
          "https://a.test",
        ]),
        embedders: some(["https://parent.test"]),
        frames: some(["https://widget.test"]),
      },
      homeDoc,
      bodyFixture,
    ),
  );
  const widgetsOnly = renderToString(
    shell(
      {
        ...config,
        frames: some(["https://widget.test"]),
      },
      homeDoc,
      bodyFixture,
    ),
  );
  return all([
    check(
      html,
      toContain(
        `name="${partnersMeta}" content="https://b.test https://a.test"`,
      ),
    ),
    check(
      html,
      toContain(
        `name="${embeddersMeta}" content="https://parent.test"`,
      ),
    ),
    check(
      html,
      toContain(
        "frame-src &#39;self&#39; https://b.test https://a.test https://widget.test",
      ),
    ),
    check(
      widgetsOnly,
      not(
        toContain(
          'http-equiv="Content-Security-Policy"',
        ),
      ),
    ),
    check(
      widgetsOnly,
      not(toContain(`name="${partnersMeta}"`)),
    ),
  ]);
});
