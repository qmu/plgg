import { runInNewContext } from "node:vm";
import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import {
  paneConstants,
  type PanePage,
  type PaneSite,
} from "plggstrap/Navigate/model/PaneJson";
import {
  makePaneCodec,
  asPanePage,
  asPaneSite,
} from "plggstrap/Navigate/usecase/asPaneJson";
import { makePaneUrls } from "plggstrap/Navigate/usecase/rebasePartnerUrl";

const revision = "a".repeat(64);
const binding = {
  base: "/en/",
  lang: "en",
  revision,
};
const page: PanePage = {
  v: 1,
  revision,
  site: "/en/site.pane.json",
  route: "/en/chapters/a.b/",
  lang: "en",
  title: "First page",
  layout: "doc",
  body: [
    {
      tag: "text",
      value: "<img src=x onerror=alert(1)>",
    },
  ],
};
const colors = (keys: ReadonlyArray<string>) =>
  Object.fromEntries(
    keys.map((key) => [key, "#123456"]),
  );
const scheme = {
  palette: colors(paneConstants.colors),
  syntax: colors(paneConstants.syntaxKinds),
};
const site = {
  v: 1,
  ...binding,
  title: "Docs",
  copyright: "Docs",
  nav: [],
  sidebar: [
    {
      text: "Chapters",
      items: [
        {
          text: "Demo",
          href: "/en/demo/",
          kind: "link",
          items: [],
        },
      ],
    },
  ],
  sidebarStyle: "tree",
  sidebarGroups: "toggle",
  contentWidth: "fill",
  languages: [
    {
      label: "English",
      code: "en",
      base: "/en/",
      prompt: "Choose",
    },
  ],
  social: [],
  theme: { light: scheme, dark: scheme },
} satisfies Omit<PaneSite, "theme"> & {
  theme: {
    light: typeof scheme;
    dark: typeof scheme;
  };
};

const pageIsValid = (value: unknown): boolean =>
  asPanePage(page.route)(value).__tag === "Ok";

test("pane page validation binds the manifest and canonical public route", () =>
  all([
    check(pageIsValid(page), toBe(true)),
    check(
      pageIsValid({ ...page, v: 2 }),
      toBe(false),
    ),
    check(
      pageIsValid({ ...page, description: null }),
      toBe(false),
    ),
    check(
      pageIsValid({
        ...page,
        route: "/en/chapters/a.b",
      }),
      toBe(false),
    ),
    check(
      pageIsValid({
        ...page,
        site: "//elsewhere/site.pane.json",
      }),
      toBe(false),
    ),
    check(
      pageIsValid({
        ...page,
        site: "/en/other/site.pane.json",
      }),
      toBe(false),
    ),
    check(
      pageIsValid({
        ...page,
        site: "/en/site.pane.json?x",
      }),
      toBe(false),
    ),
    check(
      pageIsValid({
        ...page,
        site: "/site.pane.json",
      }),
      toBe(true),
    ),
  ]));

test("pane records reject undeclared fields, executable elements and interactive links", () =>
  all([
    check(
      pageIsValid(
        JSON.parse(
          JSON.stringify(page).replace(
            "{",
            '{"__proto__":{},',
          ),
        ),
      ),
      toBe(false),
    ),
    check(
      pageIsValid({
        ...page,
        body: [
          {
            tag: "group",
            element: "script",
            children: [],
          },
        ],
      }),
      toBe(false),
    ),
    check(
      pageIsValid({
        ...page,
        body: [
          {
            tag: "group",
            element: "p",
            children: [],
            token: "keyword",
          },
        ],
      }),
      toBe(false),
    ),
    check(
      pageIsValid({
        ...page,
        body: [
          {
            tag: "group",
            element: "span",
            children: [],
            class: "pm-copy-btn",
          },
        ],
      }),
      toBe(false),
    ),
    check(
      pageIsValid({
        ...page,
        body: [
          {
            tag: "link",
            href: "/a/",
            children: [
              {
                tag: "link",
                href: "/b/",
                children: [],
              },
            ],
          },
        ],
      }),
      toBe(false),
    ),
    check(
      pageIsValid({
        ...page,
        body: [
          {
            tag: "link",
            href: "/a/",
            children: [
              {
                tag: "group",
                element: "details",
                children: [],
              },
            ],
          },
        ],
      }),
      toBe(false),
    ),
  ]));

const nested = (levels: number): unknown =>
  Array.from({ length: levels }).reduce<unknown>(
    (child) => ({
      tag: "group",
      element: "div",
      children: [child],
    }),
    { tag: "br" },
  );

test("pane nodes share depth and count limits across hero and body", () =>
  all([
    check(
      pageIsValid({
        ...page,
        body: [nested(31)],
      }),
      toBe(true),
    ),
    check(
      pageIsValid({
        ...page,
        body: [nested(32)],
      }),
      toBe(false),
    ),
    check(
      pageIsValid({
        ...page,
        body: Array.from(
          { length: 20000 },
          () => ({ tag: "br" }),
        ),
        hero: [{ tag: "hr" }],
      }),
      toBe(false),
    ),
  ]));

test("pane manifest binds locale, revision and every theme slot", () =>
  all([
    check(
      asPaneSite(binding)(site).__tag,
      toBe("Ok"),
    ),
    check(
      asPaneSite({ ...binding, lang: "ja" })(site)
        .__tag,
      toBe("Err"),
    ),
    check(
      asPaneSite({
        ...binding,
        revision: "b".repeat(64),
      })(site).__tag,
      toBe("Err"),
    ),
    check(
      asPaneSite(binding)({
        ...site,
        languages: [
          {
            ...site.languages[0],
            base: "//elsewhere/",
          },
        ],
      }).__tag,
      toBe("Err"),
    ),
    check(
      asPaneSite(binding)({
        ...site,
        theme: {
          ...site.theme,
          dark: { ...scheme, syntax: {} },
        },
      }).__tag,
      toBe("Err"),
    ),
    check(
      asPaneSite(binding)({
        ...site,
        theme: {
          ...site.theme,
          dark: {
            ...scheme,
            syntax: Object.fromEntries(
              paneConstants.syntaxKinds.map(
                (kind) => [
                  kind,
                  "url(https://elsewhere/)",
                ],
              ),
            ),
          },
        },
      }).__tag,
      toBe("Err"),
    ),
  ]));

test("serialized factories validate JSON in a new realm with only platform globals", () => {
  const source = `
    const constants = ${JSON.stringify(paneConstants)};
    const urls = (${makePaneUrls.toString()})(constants);
    const codec = (${makePaneCodec.toString()})(constants, urls);
    const page = JSON.parse(pageText);
    const site = JSON.parse(siteText);
    JSON.stringify([
      codec.page(page.route, page),
      codec.site({ base: site.base, revision: page.revision, lang: page.lang }, site),
      codec.page(page.route, { ...page, body: [{ tag: "form" }] }) === undefined,
      urls.pageLocation(["https://docs.example"], "https://docs.example" + page.route)?.file,
    ]);
  `;
  const result: unknown = runInNewContext(
    source,
    {
      URL,
      structuredClone,
      pageText: JSON.stringify(page),
      siteText: JSON.stringify(site),
    },
  );
  return all([
    check(
      source.toLowerCase().includes("</script"),
      toBe(false),
    ),
    check(
      result,
      toBe(
        JSON.stringify([
          page,
          site,
          true,
          "https://docs.example/en/chapters/a.b/index.pane.json",
        ]),
      ),
    ),
  ]);
});
