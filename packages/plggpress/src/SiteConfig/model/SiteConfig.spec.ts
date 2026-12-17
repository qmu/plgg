import {
  test,
  check,
  all,
  toBe,
  toEqual,
  okThen,
  shouldBeErr,
  errThen,
} from "plgg-test";
import { isSome, isOk, some, none } from "plgg";
import {
  type SiteConfig,
  type SiteConfigInput,
  asSiteConfig,
  asSluggerKind,
  asOrigin,
  asSiteUrl,
  defineSite,
  asLanguage,
  asSidebarItem,
} from "plggpress/SiteConfig/model/SiteConfig";
import {
  colors,
  schemeCss,
} from "plggpress/themeSupport/styleEntry";
import { resolveTheme } from "plggpress/theme/shell";

// A full palette-override input (every token, both schemes),
// all-gray except the cells the caller marks — enough to
// pass plggstrap's exhaustive asPalette.
const fullRow = (
  over: Readonly<Record<string, string>>,
): Record<string, string> => {
  const base: Record<string, string> = {};
  for (const c of colors) {
    base[c] = "#101010";
  }
  return { ...base, ...over };
};

const baseInput = {
  title: "t",
  description: "d",
  base: "/",
  nav: [],
  sidebar: [],
  social: [],
  dev: { allowedHosts: [] },
};

const japanese = {
  label: "日本語",
  base: "/",
  prompt: "表示言語を選ぶ",
  code: "ja",
};

test("sidebar link items decode beside legacy documents and nested groups", () =>
  all([
    check(
      asSidebarItem({
        text: "Legacy document",
        link: "/guide",
        items: [],
      }),
      okThen((item) =>
        toEqual(none())(item.kind),
      ),
    ),
    check(
      defineSite({
        ...baseInput,
        sidebar: [
          {
            text: "Company",
            items: [
              {
                text: "Information",
                items: [
                  {
                    text: "Contact",
                    link: "/contact",
                    kind: "link",
                    items: [],
                  },
                ],
              },
            ],
          },
        ],
      }),
      okThen((site) =>
        toEqual([
          {
            text: "Company",
            items: [
              {
                text: "Information",
                link: none(),
                kind: none(),
                items: [
                  {
                    text: "Contact",
                    link: some("/contact"),
                    kind: some("link"),
                    items: [],
                  },
                ],
              },
            ],
          },
        ])(site.sidebar),
      ),
    ),
  ]));

test("sidebar kinds reject invalid values and links without a target", () =>
  all([
    ...["route", true, 42, null, {}].map((kind) =>
      check(
        asSidebarItem({
          text: "Contact",
          link: "/contact",
          kind,
          items: [],
        }),
        shouldBeErr(),
      ),
    ),
    check(
      asSidebarItem({
        text: "Contact",
        kind: "link",
        items: [],
      }),
      shouldBeErr(),
    ),
    check(
      asSidebarItem({
        text: "Guide",
        link: "/guide",
        kind: "doc",
        items: [],
      }),
      okThen((item) =>
        toEqual(some("doc"))(item.kind),
      ),
    ),
  ]));

test("language home labels decode as optional text", () =>
  all([
    check(
      asLanguage(japanese),
      okThen((language) =>
        toEqual(none())(language.homeLabel),
      ),
    ),
    check(
      defineSite({
        ...baseInput,
        languages: [
          { ...japanese, homeLabel: "ホーム" },
          {
            label: "English",
            base: "/en/",
            prompt: "Select language",
            code: "en",
            homeLabel: "Home",
          },
        ],
      }),
      okThen((site) =>
        toEqual(
          some([
            {
              ...japanese,
              homeLabel: some("ホーム"),
            },
            {
              label: "English",
              base: "/en/",
              prompt: "Select language",
              code: "en",
              homeLabel: some("Home"),
            },
          ]),
        )(site.languages),
      ),
    ),
  ]));

test("malformed home labels are rejected at the SiteConfig boundary", () =>
  all(
    [42, null, {}, []].map((homeLabel) =>
      check(
        asSiteConfig({
          ...baseInput,
          languages: [{ ...japanese, homeLabel }],
        }),
        shouldBeErr(),
      ),
    ),
  ));

test("a SiteConfig palette override is reflected in the emitted scheme CSS", () =>
  check(
    asSiteConfig({
      ...baseInput,
      theme: {
        light: fullRow({ surface: "#abcdef" }),
        dark: fullRow({}),
      },
    }),
    okThen((c: SiteConfig) =>
      all([
        // the override validated into Some(theme)…
        toBe(true)(isSome(c.theme)),
        // …and the resolved theme's scheme CSS carries the
        // overridden hex (no source edit)
        toBe(true)(
          schemeCss(resolveTheme(c)).includes(
            "#abcdef",
          ),
        ),
      ]),
    ),
  ));

test("no theme config keeps the B&W qmu default (unchanged)", () =>
  check(
    asSiteConfig(baseInput),
    okThen((c: SiteConfig) =>
      all([
        // absent ⇒ None, so no config edit is forced
        toBe(false)(isSome(c.theme)),
        // the resolved default is the monochrome palette:
        // its light surface is #ffffff
        toBe(true)(
          schemeCss(resolveTheme(c)).includes(
            "#ffffff",
          ),
        ),
      ]),
    ),
  ));

test("an invalid palette is rejected with a path-named error", () =>
  all([
    check(
      asSiteConfig({
        ...baseInput,
        theme: {
          light: fullRow({
            surface: "not-a-hex",
          }),
          dark: fullRow({}),
        },
      }),
      shouldBeErr(),
    ),
    check(
      asSiteConfig({
        ...baseInput,
        theme: {
          light: fullRow({}),
          dark: fullRow({
            "danger-border": "nope",
          }),
        },
      }),
      errThen((e) =>
        toBe(true)(
          e.content.message.includes(
            "dark.danger-border",
          ),
        ),
      ),
    ),
  ]));

test("asSluggerKind accepts the closed set, rejects others", () =>
  all([
    check(
      asSluggerKind("vitepress"),
      okThen(toBe("vitepress")),
    ),
    check(
      asSluggerKind("github"),
      okThen(toBe("github")),
    ),
    check(asSluggerKind("mdit"), shouldBeErr()),
    check(asSluggerKind(3), shouldBeErr()),
  ]));

test("asSiteConfig omitting rawHtml/slugger yields the defaults (None)", () =>
  check(
    asSiteConfig({
      title: "t",
      description: "d",
      base: "/",
      nav: [],
      sidebar: [],
      social: [],
      dev: { allowedHosts: [] },
    }),
    okThen((c: SiteConfig) =>
      all([
        toBe(false)(isSome(c.rawHtml)),
        toBe(false)(isSome(c.slugger)),
      ]),
    ),
  ));

test("asSiteConfig validates supplied rawHtml/slugger", () =>
  check(
    asSiteConfig({
      title: "t",
      description: "d",
      base: "/",
      nav: [],
      sidebar: [],
      social: [],
      dev: { allowedHosts: [] },
      rawHtml: true,
      slugger: "github",
    }),
    okThen((c: SiteConfig) =>
      all([
        toBe(true)(
          isSome(c.rawHtml) &&
            c.rawHtml.content === true,
        ),
        toBe(true)(
          isSome(c.slugger) &&
            c.slugger.content === "github",
        ),
      ]),
    ),
  ));

test("asSiteConfig decodes srcExclude/linkIgnore, defaulting to None", () =>
  all([
    check(
      asSiteConfig({
        title: "t",
        description: "d",
        base: "/",
        nav: [],
        sidebar: [],
        social: [],
        dev: { allowedHosts: [] },
      }),
      okThen((c: SiteConfig) =>
        all([
          toBe(false)(isSome(c.srcExclude)),
          toBe(false)(isSome(c.linkIgnore)),
        ]),
      ),
    ),
    check(
      asSiteConfig({
        title: "t",
        description: "d",
        base: "/",
        nav: [],
        sidebar: [],
        social: [],
        dev: { allowedHosts: [] },
        srcExclude: ["/drafts/**"],
        linkIgnore: ["/downloads/**"],
      }),
      okThen((c: SiteConfig) =>
        all([
          toBe(true)(
            isSome(c.srcExclude) &&
              c.srcExclude.content[0] ===
                "/drafts/**",
          ),
          toBe(true)(
            isSome(c.linkIgnore) &&
              c.linkIgnore.content[0] ===
                "/downloads/**",
          ),
        ]),
      ),
    ),
  ]));

test("asSiteConfig decodes keepClasses, defaulting to None", () =>
  all([
    check(
      asSiteConfig({
        title: "t",
        description: "d",
        base: "/",
        nav: [],
        sidebar: [],
        social: [],
        dev: { allowedHosts: [] },
      }),
      okThen((c: SiteConfig) =>
        toBe(false)(
          c.keepClasses?.__tag === "Some",
        ),
      ),
    ),
    check(
      asSiteConfig({
        title: "t",
        description: "d",
        base: "/",
        nav: [],
        sidebar: [],
        social: [],
        dev: { allowedHosts: [] },
        keepClasses: ["site-banner"],
      }),
      okThen((c: SiteConfig) =>
        toBe(true)(
          c.keepClasses?.__tag === "Some" &&
            c.keepClasses.content[0] ===
              "site-banner",
        ),
      ),
    ),
  ]));

const valid = {
  title: "plgg",
  description: "The official guide.",
  base: "/plgg/",
  nav: [
    {
      text: "Guide",
      link: "/getting-started",
    },
  ],
  sidebar: [
    {
      text: "Guide",
      items: [
        {
          text: "Getting started",
          link: "/getting-started",
          items: [
            {
              text: "Install",
              link: "/install",
              items: [],
            },
          ],
        },
      ],
    },
  ],
  social: [
    {
      icon: "github",
      link: "https://github.com/qmu/plgg",
    },
  ],
  dev: {
    allowedHosts: ["plgg-guide.qmu.dev"],
  },
};

test("defineSite accepts a valid config with allowedHosts", () =>
  check(
    defineSite(valid),
    okThen((c: SiteConfig) =>
      all([
        toBe("plgg")(c.title),
        toBe("/plgg/")(c.base),
        toBe(1)(c.nav.length),
        toBe("plgg-guide.qmu.dev")(
          c.dev.allowedHosts[0] ?? "",
        ),
      ]),
    ),
  ));

test("defineSite rejects a malformed config with an InvalidError", () =>
  all([
    check(
      asSiteConfig({ title: 123 }),
      shouldBeErr(),
    ),
    check(
      asSiteConfig({ title: 123 }),
      errThen((e) =>
        toBe("InvalidError")(e.__tag),
      ),
    ),
    check(asSiteConfig(null), shouldBeErr()),
  ]));

test("defineSite accepts a minimal typed input", () => {
  const input: SiteConfigInput = {
    title: "t",
    description: "d",
    base: "/",
    nav: [],
    sidebar: [],
    social: [],
    dev: { allowedHosts: [] },
  };
  return check(
    defineSite(input),
    okThen((c: SiteConfig) =>
      all([
        toBe("t")(c.title),
        toBe("/")(c.base),
      ]),
    ),
  );
});

test("a joined site is read only as an exact https origin", () =>
  check(
    [
      "https://plggstrap.qmu.co.jp",
      "https://plggstrap.qmu.co.jp/",
      "https://plggstrap.qmu.co.jp/docs",
      "https://*.qmu.co.jp",
      "http://plggstrap.qmu.co.jp",
      "http://localhost:51830",
      "javascript:alert(1)",
      "plggstrap.qmu.co.jp",
    ]
      .map((word) => isOk(asOrigin(word)))
      .join(),
    toBe(
      "true,false,false,false,false,true,false,false",
    ),
  ));

test("the origins a page may frame are read as exact origins too", () =>
  check(
    [
      "https://challenges.cloudflare.com",
      "https://*.cloudflare.com",
      "challenges.cloudflare.com",
    ]
      .map((word) => isOk(asOrigin(word)))
      .join(),
    toBe("true,false,false"),
  ));

test("a joined site's host is one a browser's policy reads as one host", () =>
  check(
    [
      "https://a,b.example",
      "https://a;b.example",
      "https://docs.example.com:8443",
      "HTTPS://docs.example.com",
    ]
      .map((word) => isOk(asOrigin(word)))
      .join(),
    toBe("false,false,true,false"),
  ));

const mcpEndpoint = "https://example.test/mcp";

test("mcp keeps its lowercase name and takes an optional display title", () =>
  all([
    check(
      asSiteConfig({
        ...baseInput,
        mcp: {
          name: "plgg",
          endpoint: mcpEndpoint,
          title: "plgg Docs MCP",
        },
      }),
      okThen((site) =>
        toEqual(
          some({
            name: "plgg",
            endpoint: mcpEndpoint,
            title: some("plgg Docs MCP"),
          }),
        )(site.mcp),
      ),
    ),
    check(
      asSiteConfig({
        ...baseInput,
        mcp: {
          name: "plgg",
          endpoint: mcpEndpoint,
        },
      }),
      okThen((site) =>
        toEqual(
          some({
            name: "plgg",
            endpoint: mcpEndpoint,
            title: none(),
          }),
        )(site.mcp),
      ),
    ),
  ]));

test("mcp rejects an empty or non-string title", () =>
  all([
    check(
      asSiteConfig({
        ...baseInput,
        mcp: {
          name: "plgg",
          endpoint: mcpEndpoint,
          title: "  ",
        },
      }),
      shouldBeErr(),
    ),
    check(
      asSiteConfig({
        ...baseInput,
        mcp: {
          name: "plgg",
          endpoint: mcpEndpoint,
          title: 1,
        },
      }),
      shouldBeErr(),
    ),
  ]));

test("the site url is an exact https origin, and a wrong one names the url field", () =>
  all([
    check(
      [
        "https://plggstrap.qmu.co.jp",
        "https://plggstrap.qmu.co.jp/",
        "https://plggstrap.qmu.co.jp/docs",
        "plggstrap.qmu.co.jp",
      ]
        .map((word) => isOk(asSiteUrl(word)))
        .join(),
      toBe("true,false,false,false"),
    ),
    check(
      (() => {
        const r = asSiteUrl("https://a.test/");
        return r.__tag === "Err"
          ? r.content.content.message.startsWith(
              "url must be the site's public origin",
            )
          : false;
      })(),
      toBe(true),
    ),
  ]));
