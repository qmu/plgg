import {
  languageMenuClass,
  languageOptionClass,
} from "plggstrap";
import { type Option, none, some } from "plgg";
import {
  test,
  check,
  all,
  toBe,
  toContain,
  not,
} from "plgg-test";
import { renderToString } from "plggpress/framework";
import {
  themeToggleClass,
  sunClass,
  moonClass,
} from "plggpress/themeSupport/styleEntry";
import { type SiteConfig } from "plggpress/SiteConfig/model/SiteConfig";
import {
  chromeRail,
  mobileBar,
  sidebarFoot,
} from "plggpress/theme/navBar";

const config: SiteConfig = {
  title: "plgg Guide",
  description: "The plgg static guide",
  base: "/plgg/",
  nav: [],
  sidebar: [],
  social: [
    {
      icon: "github",
      link: "https://github.com/qmu/plgg",
    },
  ],
  dev: { allowedHosts: [] },
  models: none(),
  rawHtml: none(),
  slugger: none(),
  srcExclude: none(),
  linkIgnore: none(),
  theme: none(),
};

const rail = renderToString(chromeRail(config));

test("chrome rail carries the appearance toggle and social links, no nav", () =>
  all([
    check(rail, toContain('class="vp-rail ')),
    // the appearance toggle is plggstrap's SSG static
    // toggle on the framework class, both icons rendered
    check(
      rail,
      toContain(`class="${themeToggleClass}"`),
    ),
    check(rail, toContain(`class="${sunClass}"`)),
    check(
      rail,
      toContain(`class="${moonClass}"`),
    ),
    // the GitHub social link with an accessible label
    check(rail, toContain("vp-rail-social")),
    check(
      rail,
      toContain(
        'href="https://github.com/qmu/plgg"',
      ),
    ),
    check(rail, toContain('aria-label="GitHub"')),
    // the rail is chrome, not a navigation landmark
    check(rail, not(toContain("<nav"))),
  ]));

const barContent = renderToString(
  mobileBar(config, "/getting-started", true),
);

test("mobile bar shows the ☰ menu button, wordmark home link, and toggle", () =>
  all([
    check(
      barContent,
      toContain('class="vp-mobilebar '),
    ),
    // the CSS-only drawer control targets the checkbox
    check(
      barContent,
      toContain('for="vp-menu-toggle"'),
    ),
    // the wordmark links to the base root
    check(barContent, toContain('href="/plgg/"')),
    check(barContent, toContain(">plgg Guide<")),
    check(
      barContent,
      toContain(`class="${themeToggleClass}"`),
    ),
  ]));

test("mobile bar marks the wordmark current on the home route", () =>
  check(
    renderToString(mobileBar(config, "/", true)),
    toContain('aria-current="page"'),
  ));

test("mobile bar off the home route marks nothing current", () =>
  check(
    renderToString(
      mobileBar(config, "/getting-started", true),
    ),
    not(toContain('aria-current="page"')),
  ));

test("mobile bar omits the ☰ button when the page has no drawer", () =>
  check(
    renderToString(
      mobileBar(config, "/404", false),
    ),
    not(toContain('for="vp-menu-toggle"')),
  ));

test("the chrome is one group, at the TOP of the rail", () =>
  all([
    // no flex spacer pushes the controls down any more
    check(
      renderToString(chromeRail(config)),
      not(toContain("vp-rail-spacer")),
    ),
    // and the group holds both controls
    check(
      renderToString(chromeRail(config)),
      toContain("vp-rail-controls"),
    ),
    check(
      renderToString(chromeRail(config)),
      toContain("vp-rail-social"),
    ),
  ]));

test("below lg the mobile bar carries the same group, not the drawer", () =>
  check(
    renderToString(mobileBar(config, "/", true)),
    toContain("vp-mobilebar-social"),
  ));

const bilingual = (base: string): SiteConfig => ({
  ...config,
  base,
  languages: some([
    {
      label: "日本語",
      base: "/",
      code: "ja",
      prompt: "表示言語を選ぶ",
    },
    {
      label: "English",
      base: "/en/",
      code: "en",
      prompt: "Select language",
    },
  ]),
});

test("languageSwitch links the same route in every language", () => {
  const ja = renderToString(
    sidebarFoot(bilingual("/"), "/guide/x/"),
  );
  const en = renderToString(
    sidebarFoot(bilingual("/en/"), "/guide/x/"),
  );
  return all([
    check(ja, toContain('href="/guide/x/"')),
    check(ja, toContain('href="/en/guide/x/"')),
    check(
      ja,
      toContain('aria-label="表示言語を選ぶ"'),
    ),
    check(ja, toContain('data-opens="up"')),
    check(
      en,
      toContain('aria-label="Select language"'),
    ),
    check(
      en,
      toContain(
        `href="/en/guide/x/" class="${languageOptionClass}" aria-current="true"`,
      ),
    ),
  ]);
});

test("languageSwitch is absent with fewer than two languages", () =>
  check(
    renderToString(sidebarFoot(config, "/")),
    not(toContain(languageMenuClass)),
  ));

const withMcp = (
  title: Option<string>,
  base = "/en/",
): SiteConfig => ({
  ...bilingual(base),
  mcp: some({
    name: "plgg",
    endpoint: "https://example.test/mcp",
    title,
  }),
});

test("the MCP panel names the server first when it has a display title", () => {
  const en = renderToString(
    sidebarFoot(
      withMcp(some("plgg Docs MCP")),
      "/",
    ),
  );
  const ja = renderToString(
    sidebarFoot(
      withMcp(some("plgg Docs MCP"), "/"),
      "/",
    ),
  );
  return all([
    check(en, toContain(">Name<")),
    check(en, toContain("plgg Docs MCP")),
    check(ja, toContain(">名前<")),
    // the name comes before the endpoint
    check(
      en.indexOf(">Name<") <
        en.indexOf(">Endpoint<"),
      toBe(true),
    ),
    // the id still forms the Claude Code command
    check(
      en,
      toContain(
        "claude mcp add --transport http plgg https://example.test/mcp",
      ),
    ),
  ]);
});

test("the MCP panel has no name field without a title", () =>
  check(
    renderToString(
      sidebarFoot(withMcp(none()), "/"),
    ),
    not(toContain(">Name<")),
  ));
