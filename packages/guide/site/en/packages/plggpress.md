# plggpress

A generator that builds static documentation sites from Markdown. The site's structure lives in a typed config file, and every internal link is checked at build time. Pages are assembled from [plggmatic](/packages/plggmatic/) parts, so a site needs no CSS of its own. This site is built with plggpress.

```plgg-flow
node Cfg at 60 -165 label "site.config.ts"
node Md at -200 -165 label "content/*.md"
node Def at 60 -55 label "defineSite"
node Parse at -200 -55 label "plgg-md"
node Check at -200 55 label "Link check"
node Theme at 60 165 label "plggmatic parts"
node Press at 60 55 label "Page assembly"
node Out at 250 55 label "Static HTML"
Cfg -> Def
Def -> Press "SiteConfig"
Md -> Parse
Parse -> Check "links"
Check -> Press "all valid"
Theme -> Press
Press -> Out
```

The config is validated by `defineSite` into a `SiteConfig`; the Markdown is read by plgg-md and its links are checked. Only when both pass are the pages assembled from plggmatic parts and written out as static HTML.

## Install

```sh
npm install plggpress
```

## Usage

### File layout

Describe the site in `site.config.ts` and add Markdown files. A file's location is its URL.

```text
site.config.ts
content/
  index.md          → /
  guide/
    setup.md        → /guide/setup/
```

### Site config

`site.config.ts` exports the config object as its `export default`. Adding `satisfies SiteConfigInput` catches mistakes while you write it.

### `plggpress-site-config.ts`

```ts
import { type SiteConfigInput } from "plggpress";

const config = {
  title: "My Library",
  description: "Documentation for My Library",
  base: "/",
  nav: [{ text: "Guide", link: "/guide/setup/" }],
  sidebar: [
    {
      text: "Guide",
      items: [
        {
          text: "Setup",
          link: "/guide/setup/",
          items: [],
        },
      ],
    },
  ],
  social: [
    {
      icon: "github",
      link: "https://github.com/example/my-library",
    },
  ],
  dev: { allowedHosts: ["localhost"] },
} satisfies SiteConfigInput;

export default config;
```

When loaded, the config is validated by `defineSite`. The result is a `Result`: a typed `SiteConfig` on success, or an `InvalidError` naming the offending field on failure.

```ts
import assert from "node:assert/strict";
import { isOk } from "plgg";
import { defineSite } from "plggpress";
import config from "./plggpress-site-config.ts";

const site = defineSite(config);
assert.ok(isOk(site));
if (isOk(site)) {
  assert.equal(site.content.title, "My Library");
  assert.equal(site.content.base, "/");
}
```

### Commands

| Command | What it does |
| --- | --- |
| `plggpress dev` | Development server. The browser reloads when a file changes. |
| `plggpress build --config site.config.ts --contentDir content --outDir dist` | Writes every page as static files. |
| `plggpress serve --config site.config.ts --contentDir content --port 3000` | Serves the same pages from a long-running server. |

```sh
npx plggpress dev --contentDir content
npx plggpress build --config site.config.ts --contentDir content --outDir dist
```

All three modes share the same config and the same rendering, so the page you see while developing is the same HTML the build writes. `dev` is for writing; publish the output of `build`.

### Link checking

The build checks every link within the site, including links to headings (after `#`). A broken link fails the build and names the page and the link. The check is published as a pure function.

```ts
import assert from "node:assert/strict";
import { isErr } from "plgg";
import { checkLinks, pageLinks } from "plggpress";

const result = checkLinks("/")([
  pageLinks("/", [], ["/guide/setup/", "/missing/"]),
  pageLinks("/guide/setup/", ["install"], ["/#top"]),
]);

assert.ok(isErr(result));
if (isErr(result)) {
  assert.deepEqual(
    result.content.content.broken.map((b) => b.reason),
    ["unknown route /missing/", "unknown anchor #top on /"],
  );
}
```

`pageLinks(route, slugs, links)` is a page's URL, the IDs of its headings, and the links written on it.

### Base path

To publish a site under a path such as `/docs/`, set `base`. Every internal link goes through `href`, which adds the base path and drops the `.md` extension.

```ts
import assert from "node:assert/strict";
import { href, isExternalHref } from "plggpress";

const link = href("/docs/");
assert.equal(
  link("/guide/setup.md#install"),
  "/docs/guide/setup#install",
);
assert.equal(
  link("https://example.com/"),
  "https://example.com/",
);
assert.ok(isExternalHref("https://example.com/"));
```

## Main config fields

| Field | Description |
| --- | --- |
| `title`, `description` | The site's name and description |
| `base` | The path the site is published under |
| `nav`, `sidebar` | Top links and sidebar structure |
| `sidebarStyle` | Sidebar display: `plain`, `tree` or `numbered` |
| `languages` | Language switching |
| `social` | Links such as GitHub |
| `srcExclude` | URL patterns of pages not to build |
| `linkIgnore` | URL patterns the link check skips |
| `keepClasses` | Classes whose rules the stylesheet keeps though no page has them (for parts added after the build) |
| `theme`, `appearance` | Overrides for colors and look |
| `models` | Types for frontmatter, checked at build time |

## Main API

| Name | Description |
| --- | --- |
| `defineSite`, `asSiteConfig` | Validate a config into a `SiteConfig` |
| `SiteConfig`, `SiteConfigInput` | The config types after and before validation |
| `loadConfig` | Loads and validates `site.config.ts` |
| `build` | Builds the site |
| `pressRouter` | The router that renders pages, shared by `dev`, `serve` and `build` |
| `href`, `isExternalHref` | Links with the base path; external link test |
| `checkLinks`, `pageLinks`, `collectPageLinks` | Link checking |
| `contentModel`, `bindModel`, `textField`, `numberField`, `booleanField`, `listField`, `groupField` | Declare frontmatter types |
| `checkModels` | Checks pages' frontmatter against the types |
| `collectPages` | Collects the Markdown files |

## Diagrams in Markdown

A code fence with the language `plgg-diagram` is embedded in the HTML as a diagram. It is drawn by [plgg-flow](/packages/plgg-flow/) and can be panned and rotated on the page. Without JavaScript, the initial diagram and its source are still readable.

````text
```plgg-diagram
diagram orders {
  node cart "Cart" { out submit: Order }
  node api "Order API" { in receive: Order }
  cart.submit -> api.receive "send the order"
}
```
````

## Limitations

- The package is experimental; its API may change.
- ESM only.
- With `OPENAI_API_KEY` set, `plggpress dev` adds voice editing of the page you are viewing. It exists only in development; build output contains none of it.

Full documentation is on the [plggpress site](https://plggpress.qmu.co.jp/).

## Related

- [plggmatic](/packages/plggmatic/)
- [plgg-view](/packages/plgg-view/)
- [plgg-flow](/packages/plgg-flow/)
