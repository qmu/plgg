# plggpress

> **UNSTABLE** - Experimental study work. Part of the [plgg monorepo](../../README.md).

A **VitePress-like static-site generator**, built from scratch
on the plgg family. It owns a typed `SiteConfig` contract
(information architecture + home data), a single base-path
`href` resolver, a config-loading CLI (the `plggpress` bin),
and a build pipeline with a **build-time dead-link checker**.
It is the engine that builds [the guide](../guide/).

## Why this package exists

plggpress carries a generic web **framework** internally
(`src/framework/` — config loading, a router builder,
static-build + CLI orchestration, absorbed from the retired
app-framework facade; the design-system package now lives
outside this monorepo).
That framework also wraps the whole mid-library stack (view,
server/http, md, highlight); plggpress supplies the docs-site
specifics on top of it — the `SiteConfig` type and the
`defineSite` validator a site's `site.config.ts` imports, plus
the content pipeline that turns Markdown into pages:

```
plgg ── (internal framework) ── plggpress ── a docs site (e.g. the guide)
```

## How it's organized

- **SiteConfig** — the typed IA + home-data contract and its
  `asSiteConfig` / `defineSite` boundary validators (`Ok` is a
  typed `SiteConfig`, `Err` names the offending field).
- **Href** — the single base-path link resolver (`href`,
  `isExternalHref`) every internal link routes through.
- **CheckLinks** — `collectPageLinks` + `checkLinks`, the pure
  dead-link pass that fails the build on any broken internal
  link or bad fragment.
- **Press** — `PressOptions`, the `BuildReport`, and the error
  vocabulary; **build** + **loadConfig** drive a run, and
  **theme** / **router** render the pages.

Content is parsed by [`plgg-md`](../plgg-md/) and highlighted
by [`plgg-highlight`](../plgg-highlight/); the output is served
through [`plgg-server`](../plgg-server/) — reached through the
internal framework facade (`plggpress/framework`, including its
`plggpress/framework/ssg` and `plggpress/framework/style`
subpaths). plggpress depends on the plgg family directly
(`plgg`, `plgg-http`, `plgg-server`, `plgg-view`, `plgg-md`,
`plgg-highlight`, `plgg-cli`) and is ESM-only. The static
theme support used by the guide is local to plggpress.

## Usage

Three modes, **one `site.config.ts`, one `loadConfig`, one
`pressRouter`** — served HTML is byte-identical to built HTML:

| Mode | Command | What it is |
| --- | --- | --- |
| **build** | `plggpress build --config site.config.ts --contentDir . --outDir dist` | SSG — renders every route to static files (the public reader path, served over a CDN). |
| **serve** | `plggpress serve --config site.config.ts --contentDir . --port 3000` | A persistent `node:http` instance rendering the SAME router live; config loaded once at startup, no watch. The mount point for the later `/api`, `/admin`, `/auth`, `/mcp` subtrees (`server/pressServer.ts`). |
| **dev** | `plggpress dev [--contentDir docs] [--config site.config.ts] [--port 5173] [--host tunnel.example.dev] [--watch-theme]` | Authoring hot-reload — the same router, re-imported on every edit to `--contentDir` / `--config`, with the browser reloaded over SSE. `serve` is not its return (no watch, no re-import). |

`dev` needs **no wiring**: run it in a docs repo whose only
dependency is plggpress and it serves. It defaults to `docs/`
when the repo has one and the working directory otherwise
(`--contentDir` settles the rest), finds the theme from the
running CLI's own location, and watches only your content —
`--watch-theme` opts into watching plggpress's source, for
co-developing the theme itself.

This reverses an earlier stance ("hot-reload is a toolchain
concern; plggpress ships no `dev` command"). Every consumer had
to hand-write a `bundle.config.ts`, a `devEntry.ts`, and take a
bundler dependency to read their own Markdown. Removing that
friction is what plggpress is for, so `dev` now runs
plggpress's OWN persistent surface (`framework/DevServer`): the
same render path, wrapped in a live-reload channel it controls,
with a live-edit bridge mounted at the process root.

**dev is for authoring, not hosting.** Production stays
`plggpress build` (SSG/CDN) or `plgg-cms`'s `serve`.

A local dev session listens on IPv4 loopback. A non-loopback hostname in
`dev.allowedHosts` or `--host` enables a network listener. Put that listener
behind an authenticated proxy and restrict direct network access to it. The
live editor can modify Markdown, and voice sessions can spend the operator's
API credit. Browser requests to these endpoints must use same-origin JSON.
Source document links must resolve to regular Markdown files inside
`contentDir`. Concurrent edits to the same document return HTTP 409 so the
caller can refresh and retry.

### Editing by voice (dev only)

Set `OPENAI_API_KEY` before `plggpress dev` and every page
gains a voice panel: you talk about the document you are
looking at, and the assistant edits it.

```sh
OPENAI_API_KEY=sk-… npx plggpress dev
```

- The standing key **never reaches the browser**. The dev
  server mints a short-lived OpenAI Realtime client secret
  server-side (`POST /__plggpress_voice/session`) and hands
  over only that grant.
- The session is grounded in the document behind the route you
  are on: the server resolves it through the render path's own
  route→`*.md` mapping, so the assistant reads exactly the file
  the page was rendered from — and the model never names a
  file.
- Its `edit_doc` tool posts through the **existing** live-edit
  bridge (`POST /__plggpress_patch`), which authorizes the
  path, applies the one located span, and writes atomically.
  There is no second write path.
- Its `focus_section` tool moves the page to a section of the
  same document, named by its **heading text in the writer's
  own words** (case and punctuation forgiven, so "structures
  and errors" finds `## Structures & Errors`). Read-only and
  entirely client-side: it resolves the words against the
  heading ids the page already emits, scrolls there and moves
  focus so assistive technology follows, and adds no route.
  An unknown heading, or one that names two sections, comes
  back to the assistant as something to ask about — never a
  silent guess.
- The edited page updates **in place** while the realtime
  session stays connected: with a session live the reload frame
  is arbitrated into a content swap rather than a
  `location.reload()`, which would destroy the page's JS
  context and with it the connection.

Without the key nothing changes: no panel, no client script, no
mint route, and `plggpress dev` behaves exactly as it did
before. The whole surface is dev-only — a `plggpress build`
output contains none of it.

## Config: imports, srcExclude & link-ignore

**Extensionless relative imports in `site.config.ts` work.**
The CLI launcher registers a resolver hook, so a config that
sources its IA from a shared module — `import { nav } from
"../ia/nav"` — resolves the `.ts` (or `/index.ts`) without an
explicit extension, the same spelling vite/VitePress accept.
(The hook is registered by `bin/plggpress.mjs`, so this
applies when the config is loaded through the `plggpress` CLI.)

**Excluding side files and ignoring non-page links.** Two
optional `SiteConfig` fields, both `None` by default (so
existing configs are unchanged), take minimal glob patterns
(`*` within a segment, `**` across, `?` one char):

- `srcExclude` — glob patterns matched against **routes**;
  a matching page is not built (drafts, fixtures, redirect
  stubs). VitePress's `srcExclude` role.
- `linkIgnore` — glob patterns of internal link targets the
  dead-link checker **skips**, for a page that links to an
  existing non-page file the pure checker can't see (a
  download, a co-located data file at an extensionless path).
  (Targets whose path already carries an extension — a
  `.json`, `.png` — and the 404 page are exempt already.)

```ts
export default defineSite({
  // …
  srcExclude: ["/drafts/**", "/**/fixtures/**"],
  linkIgnore: ["/downloads/**"],
});
```

## Conventions

- `as` / `any` / `ts-ignore` are prohibited (see root
  `CLAUDE.md`); untrusted config crosses into the typed core
  through `defineSite`.
- After editing a `file:`-linked dependency's source, rebuild
  its `dist` or this package won't see new exports.

### Embedding diagrams in Markdown

````markdown
```plgg-diagram
diagram orders {
  group shop "Store" {
    node cart "Cart" { out submit: Order }
  }
  node api "Order API" { in receive: Order }
  cart.submit -> api.receive "Submit order"
}
```
````

plggpress renders the initial diagram directly into the page HTML.
Each diagram supports independent panning, rotation, and live source
editing in the browser, while the initial figure and source remain
readable with JavaScript disabled. Edits made on the page apply only
to the current view; update the Markdown fence and rebuild to persist
changes.

Pass a comma-separated `tools` list on a `plgg-flow` fence — such as
`plgg-flow fill dsl tools=routes,snap` — to render toolbar controls in
the listed order: `routes` switches edge routing across the diagram,
`snap` adjusts grid spacing, `split` inserts a node onto the leading
edge, and `views` toggles between flat and isometric projection on
roomless diagrams.

### Registering a fence part

Place an optional `site.parts.ts` beside `site.config.ts`, or pass
`--parts <path>` to build or dev. A matching name replaces the built-in
`plgg-flow` or `plgg-diagram` part.

```ts
import type { Part } from "plggpress";
import { el, text } from "plgg-view";

export default {
  parts: [{
    name: "counter",
    render: (code) => el("pre", [], [text(code)]),
    css: '[data-island="counter"] { color: var(--pm-text) }',
    runtime: "./dist/counter.js",
  }] satisfies readonly Part[],
};
```

Build the browser ES module ahead of time. Its default export takes
the mount element and `{ code, info }` and may return a disposal
function. Runtime paths and package specifiers resolve from the site
directory. The static render remains readable with JavaScript disabled.
