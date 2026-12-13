// @plgg-test-environment dom
import {
  all,
  check,
  test,
  toBe,
  toContain,
} from "plgg-test";
import { directAttr } from "plggstrap/Meta/model/classHooks";
import {
  columnAttr,
  spanAttr,
  stripAttr,
} from "plggstrap/Navigate/model/marker";
import {
  type PanePage,
  paneConstants,
} from "plggstrap/Navigate/model/PaneJson";
import { makePaneCodec } from "plggstrap/Navigate/usecase/asPaneJson";
import { makePaneUrls } from "plggstrap/Navigate/usecase/rebasePartnerUrl";
import { partnerPaneRenderer } from "plggstrap/Navigate/usecase/renderPartnerPane";

const host = "https://host.example";
const origin = "https://partner.example";
const pageHref = origin + "/en/page/";
const renderer = partnerPaneRenderer(
  document,
  [origin],
  host,
);
const revision = "b".repeat(64);
const base = "/en/";
const lang = "en";

const palette = (keys: ReadonlyArray<string>) =>
  Object.fromEntries(
    keys.map((key) => [key, "#123456"]),
  );
const scheme = {
  palette: palette(paneConstants.colors),
  syntax: palette(paneConstants.syntaxKinds),
};
const site = makePaneCodec(
  paneConstants,
  makePaneUrls(paneConstants),
).site(
  { base, lang, revision },
  {
    v: 1,
    base,
    lang,
    revision,
    title: "Partner",
    copyright: "Partner",
    nav: [],
    sidebar: [],
    languages: [],
    social: [],
    contentWidth: "fill",
    sidebarStyle: "tree",
    sidebarGroups: "toggle",
    theme: { light: scheme, dark: scheme },
  },
);

test("partner content is created as closed DOM and outbound actions stay direct", () => {
  if (!site) return check(false, toBe(true));
  const page: PanePage = {
    v: 1,
    route: "/en/page/",
    lang,
    revision,
    site: "/en/site.pane.json",
    title: "Foreign page",
    layout: "doc",
    body: [
      {
        tag: "text",
        value: "<script>untrusted</script>",
      },
      {
        tag: "link",
        href: "javascript:bad()",
        children: [
          { tag: "text", value: "Unsafe target" },
        ],
      },
      {
        tag: "link",
        href: host + "/back/",
        children: [
          { tag: "text", value: "Host" },
        ],
      },
      {
        tag: "link",
        href: "../next/",
        children: [
          { tag: "text", value: "Next" },
        ],
      },
      {
        tag: "illustration",
        alt: "Foreign image",
        href: "https://another.example/art.png",
      },
      {
        tag: "illustration",
        alt: "Partner image",
        href: "art.png",
      },
      {
        tag: "island",
        kind: "other",
        children: [],
      },
    ],
  };
  const column = renderer.buildPartnerColumn(
    {
      href: pageHref,
      span: "passage",
      close: () => undefined,
    },
    site,
    page,
  );
  const anchors = Array.from(
    column.querySelectorAll("a"),
  );
  return all([
    check(
      column.getAttribute(columnAttr),
      toBe(pageHref),
    ),
    check(
      column.getAttribute(spanAttr),
      toBe("passage"),
    ),
    check(
      column.querySelector("script"),
      toBe(null),
    ),
    check(
      column.querySelector("img"),
      toBe(null),
    ),
    check(
      column.textContent,
      toContain("<script>untrusted</script>"),
    ),
    check(
      column.textContent,
      toContain("Unsafe target"),
    ),
    check(
      anchors
        .map((link) => link.getAttribute("href"))
        .join(" "),
      toBe(
        [
          host + "/back/",
          origin + "/en/next/",
          pageHref + "art.png",
          pageHref,
        ].join(" "),
      ),
    ),
    check(
      anchors.filter((link) =>
        link.hasAttribute(directAttr),
      ).length,
      toBe(3),
    ),
  ]);
});

test("a fallback remains a real column with a direct escape and its own close control", () => {
  let closed = "";
  const entry = {
    href: pageHref,
    span: "passage",
    close: (node: HTMLElement) => {
      closed =
        node.getAttribute(columnAttr) ?? "";
    },
  };
  const view = renderer.buildPartnerShell(
    new URL(pageHref),
  );
  const fallback = renderer.buildFallbackColumn(
    entry,
    lang,
  );
  view.strip.appendChild(fallback);
  fallback
    .querySelector("button")
    ?.dispatchEvent(new Event("click"));
  return all([
    check(
      view.shell.hasAttribute(columnAttr),
      toBe(false),
    ),
    check(
      view.strip.hasAttribute(stripAttr),
      toBe(true),
    ),
    check(
      fallback
        .querySelector("a")
        ?.getAttribute("href"),
      toBe(pageHref),
    ),
    check(
      fallback
        .querySelector("a")
        ?.hasAttribute(directAttr),
      toBe(true),
    ),
    check(closed, toBe(pageHref)),
  ]);
});
