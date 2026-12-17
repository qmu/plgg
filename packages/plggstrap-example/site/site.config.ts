import { mcpServer } from "./mcpServer.ts";
import { joinedTo } from "../../../sites.ts";
import type { SiteConfigInput } from "plggpress";
import { pagesFor } from "../src/catalog/pages.ts";
import {
  baseOf,
  labels,
  localeOf,
} from "../src/catalog/locale.ts";
import { routeOf } from "../src/site/pagePart.ts";
import { componentCategoryMembers } from "../src/catalog/componentCategories.ts";

const locale = localeOf(process.env.SITE_LOCALE);
const label = labels(locale);
const pages = pagesFor(locale);
const members = componentCategoryMembers(label);
// the component pages a category gathers, one level
// deeper than the section it sits in
const nested = (id: string) =>
  (members.get(id) ?? []).flatMap((memberId) =>
    pages
      .filter((page) => page.id === memberId)
      .map((page) => ({
        text: page.title,
        link: routeOf(page.id),
        items: [],
      })),
  );
// a page with no group has an address but no place in
// the sidebar (a component, shown on its category page)
const sections = [
  ...new Set(pages.map((page) => page.group)),
].filter((group) => group !== "");
export default {
  title: "plggstrap",
  copyright: "qmu co.,Inc.",
  description: label(
    "複数列レイアウトの UI を構築し、各コンポーネントの動作をその場で試せる plggstrap のガイドです。",
    "Build a column-based interface and try its components in place.",
  ),
  base: baseOf(locale),
  nav: [],
  sidebar: [
    ...sections
      .filter((text) =>
        pages.some(
          (page) =>
            page.group === text &&
            routeOf(page.id) !== "/",
        ),
      )
      .map((text) => ({
        text,
        items: pages
          .filter(
            (page) =>
              page.group === text &&
              routeOf(page.id) !== "/",
          )
          // a category bundles its component pages under a
          // toggle of its own, with no page of its own
          .map((page) =>
            nested(page.id).length > 0
              ? {
                  text: page.title,
                  items: nested(page.id),
                }
              : {
                  text: page.title,
                  link: routeOf(page.id),
                  items: [],
                },
          ),
      })),
  ],
  languages: [
    {
      label: "日本語",
      base: "/",
      code: "ja",
      prompt: "言語を選択",
    },
    {
      label: "English",
      base: "/en/",
      code: "en",
      prompt: "Select language",
    },
  ],
  mcp: mcpServer,
  social: [
    {
      icon: "github",
      link: "https://github.com/qmu/plgg",
    },
  ],
  dev: {
    allowedHosts: (
      process.env.SITE_DEV_HOSTS ?? ""
    )
      .split(",")
      .map((host) => host.trim())
      .filter((host) => host !== ""),
  },
  ...joinedTo("https://plggstrap.qmu.co.jp"),
  // the public origin: canonical links are absolute
  // and the build writes the sitemap and robots.txt line
  url: "https://plggstrap.qmu.co.jp",
  pwa: {},
} satisfies SiteConfigInput;
