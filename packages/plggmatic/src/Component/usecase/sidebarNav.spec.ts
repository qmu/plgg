import {
  test,
  check,
  all,
  toBe,
  toContain,
  not,
} from "plgg-test";
import { some, none } from "plgg";
import { renderToString } from "plgg-view";
import { defaultTheme } from "plggmatic/Style";
import {
  type NavGroup,
  sidebarNav,
  sidebarNavCss,
  sidebarNavRevealScript,
} from "plggmatic/Component/usecase/sidebarNav";

const groups: ReadonlyArray<NavGroup> = [
  {
    label: "Guide",
    items: [
      {
        label: "Start",
        href: some("/start"),
        children: [],
      },
      {
        label: "Soon",
        href: none(),
        children: [],
      },
    ],
  },
  {
    label: "Reference",
    items: [
      {
        label: "Concepts",
        href: none(),
        children: [
          {
            label: "Option",
            href: some("/concepts/option"),
            children: [],
          },
        ],
      },
    ],
  },
];

const render = (
  toggle: boolean,
  numbered: boolean,
  at: string,
) =>
  renderToString(
    sidebarNav({
      groups,
      resolve: (href) => "/base" + href,
      current: (href) => href === at,
      toggle,
      numbered,
      label: "Sidebar navigation",
    }),
  );

test("always-open groups are plain headers with no disclosure and no script", () => {
  const html = render(false, false, "/start");
  return all([
    check(
      html,
      toContain('class="pm-nav-group-title"'),
    ),
    check(html, not(toContain("<details"))),
    check(html, not(toContain("<script"))),
    check(
      html,
      toContain(
        'aria-label="Sidebar navigation"',
      ),
    ),
  ]);
});

test("links go through the host's resolver and exactly the current one is marked", () => {
  const html = render(false, false, "/start");
  return all([
    check(html, toContain('href="/base/start"')),
    check(
      html,
      toContain('href="/base/concepts/option"'),
    ),
    check(
      html.split('aria-current="page"').length,
      toBe(2),
    ),
    check(html, toContain('class="pm-nav-flat"')),
    check(
      html,
      toContain('class="pm-nav-subgroup-title"'),
    ),
  ]);
});

test("toggle groups are named disclosures, open only where the current page lives - also when it is nested", () => {
  const html = render(
    true,
    true,
    "/concepts/option",
  );
  const opened = html
    .split("<details")
    .slice(1)
    .filter((d) =>
      d
        .split(">")[0]!
        .includes('class="pm-nav-group"'),
    );
  return all([
    check(opened.length, toBe(2)),
    check(
      opened
        .map((d) =>
          d.split(">")[0]!.includes("open"),
        )
        .join(),
      toBe("false,true"),
    ),
    // groups open independently: none carries a shared
    // `name`, which would close the others (an accordion)
    check(
      opened.some((d) =>
        d.split(">")[0]!.includes("name="),
      ),
      toBe(false),
    ),
  ]);
});

test("numbered rows are asked for on the nav itself", () =>
  check(
    render(false, true, "/start"),
    toContain('class="pm-nav pm-nav-numbered"'),
  ));

test("the stylesheet and the reveal statement survive an SSR text escaper", () => {
  const css = sidebarNavCss(defaultTheme);
  return all([
    check(/[<>&]/.test(css), toBe(false)),
    check(
      css,
      toContain(".pm-nav-link[aria-current]"),
    ),
    check(
      sidebarNavRevealScript.includes("</script"),
      toBe(false),
    ),
  ]);
});

test("a row carries its own id, tooltip and quiet hint, and the hint is outside the marked words", () => {
  const html = renderToString(
    sidebarNav({
      groups: [
        {
          label: "",
          items: [
            {
              label: "Chats",
              href: some("/chats"),
              children: [],
              id: "tab-chats",
            },
          ],
        },
        {
          label: "Tools",
          items: [
            {
              label: "Flow",
              href: some("/flow"),
              children: [],
              id: "tab-flow",
              title: "States a chat passes",
              hint: "unsaved",
            },
          ],
        },
      ],
      resolve: (href) => href,
      current: (href) => href === "/flow",
      toggle: true,
      numbered: false,
      label: "Menu",
    }),
  );
  return all([
    check(html, toContain('id="tab-chats"')),
    check(
      html,
      toContain(
        'id="tab-flow" href="/flow" aria-current="page" title="States a chat passes"',
      ),
    ),
    check(
      html,
      toContain(
        '<span class="pm-nav-label">Flow</span><span class="pm-hint">unsaved</span>',
      ),
    ),
    // The untitled group has no title row and no disclosure.
    check(
      html.split("pm-nav-group-title").length,
      toBe(2),
    ),
    check(html.split("<details").length, toBe(2)),
  ]);
});

test("a nested toggle group bundles links: a label, not a page, open only around the current page", () => {
  const html = renderToString(
    sidebarNav({
      groups: [
        {
          label: "Components",
          items: [
            {
              label: "Actions",
              href: none(),
              children: [
                {
                  label: "Toolbar",
                  href: some("/toolbar"),
                  children: [],
                },
              ],
            },
            {
              label: "Forms",
              href: none(),
              children: [
                {
                  label: "Fields",
                  href: some("/fields"),
                  children: [],
                },
              ],
            },
          ],
        },
      ],
      resolve: (href) => href,
      current: (href) => href === "/toolbar",
      toggle: true,
      numbered: false,
      label: "Sidebar",
    }),
  );
  return all([
    check(
      html.split('aria-current="page"').length,
      toBe(2),
    ),
    check(
      html.includes(
        '<details class="pm-nav-subgroup" open',
      ),
      toBe(true),
    ),
    check(
      html.split(
        '<details class="pm-nav-subgroup">',
      ).length,
      toBe(2),
    ),
  ]);
});
