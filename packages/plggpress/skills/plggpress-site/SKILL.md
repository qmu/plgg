---
name: plggpress-site
description: "Use when building or reviewing a plggpress documentation site, configuring its sidebar or cross-site columns, or debugging Markdown links and build failures."
---

# Build and check a plggpress site

When adding a page, trace it from the content directory through its generated route to the sidebar and incoming links.

## Configure the site

- Default-export an object from `site.config.ts`. Include `title`, `description`, `base`, `nav`, `sidebar`, `social` and `dev`. Empty values can be `nav: []`, `social: []` and `dev: { allowedHosts: [] }`. For type checking, use `satisfies SiteConfigInput` with the type imported from `plggpress`. (`/en/start`, `/en/config`)
- This theme uses `sidebar` for navigation. Omit `link` on grouping labels and give every leaf `items: []`. For a route served by your own server, add `kind: "link"` to its sidebar item. This declares the route for link checking without generating a page. (`/en/layout`)
- To open B in a column on A, put B’s origin in A’s `partners` and A’s origin in B’s `embedders`. Use exact HTTPS origins without a path or trailing slash. `frames` is for embedded widgets. (`/en/joining`)

## Write and validate pages

- `notes/index.md` becomes `/notes/` and `notes/tools.md` becomes `/notes/tools/`. From a sibling, use `[Tools](./tools.md)` or `[Tools](/notes/tools/)`. Both respect `base`, so leave the locale prefix out of the link. (`/en/markdown`)
- For frontmatter validation, add `bindModel("/inventory/", model)` to the config’s `models` array. The match is by route prefix. Keep the trailing slash to select a directory. (`/en/checks`)
- Pass `--contentDir docs` explicitly to both `dev` and `build` for a site rooted in `docs/`. Dev prefers `docs/` when present, while build defaults to the working directory. Restart dev after adding a page or changing config. (`/en/cli`)
- Run `npx plggpress build --contentDir docs --outDir dist` to check links. For `unknown route`, compare the link with the destination filename. For `unknown anchor`, check the destination heading and the configured `slugger`. (`/en/checks`, `/en/config`)
- Use `srcExclude` to omit source routes. Use `linkIgnore` to skip checking specific targets such as extensionless downloads. Match the emitted target **including** its base path. (`/en/checks`)
- Each build replaces its output directory. Use a dedicated directory and build the root edition into `dist/` before building a nested edition into `dist/en/`. (`/en/operations`)

## Look up details on the plggpress MCP server

Use `list_collections({})` to inspect the schema. Try `search_content({ query: "linkIgnore" })` or search for `bindModel`, `--contentDir` or `embedders`.
Read a cited path with `get_article({ collection: "docs", path: "/en/checks" })`. For interactive Markdown, see `/en/parts` for custom fence registration and `/en/sheets` for diagram layouts.
