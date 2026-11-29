import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { some, none } from "plgg";
import { renderToString } from "plggpress/framework";
import { type SiteConfig } from "plggpress/SiteConfig/model/SiteConfig";
import {
  readingOrder,
  pagerFor,
} from "plggpress/theme/pager";

const config: SiteConfig = {
  title: "t",
  description: "d",
  base: "/",
  nav: [],
  sidebar: [
    {
      text: "A",
      items: [
        {
          text: "One",
          link: some("/one/"),
          items: [],
        },
        {
          text: "Group",
          link: none(),
          items: [
            {
              text: "Two",
              link: some("/two/"),
              items: [],
            },
          ],
        },
      ],
    },
    {
      text: "B",
      items: [
        {
          text: "Three",
          link: some("/three/"),
          items: [],
        },
      ],
    },
  ],
  social: [],
  dev: { allowedHosts: [] },
  models: none(),
  rawHtml: none(),
  slugger: none(),
  srcExclude: none(),
  linkIgnore: none(),
  theme: none(),
};

test("the reading order walks every linked entry top to bottom", () =>
  check(
    readingOrder(config)
      .map((e) => e.link)
      .join(" "),
    toBe("/one/ /two/ /three/"),
  ));

const middle = pagerFor(config, "/", "/two/");

test("a middle page links both neighbours", () =>
  all([
    check(middle.__tag, toBe("Some")),
    check(
      middle.__tag === "Some" &&
        renderToString(middle.content).includes(
          'href="/one/"',
        ) &&
        renderToString(middle.content).includes(
          'href="/three/"',
        ),
      toBe(true),
    ),
  ]));

test("the first page has no previous link", () => {
  const first = pagerFor(config, "/", "/one/");
  return check(
    first.__tag === "Some" &&
      renderToString(first.content).includes(
        'rel="prev"',
      ),
    toBe(false),
  );
});

test("a page outside the sidebar gets no pager", () =>
  check(
    pagerFor(config, "/", "/").__tag,
    toBe("None"),
  ));
