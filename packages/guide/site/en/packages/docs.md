# Documents and sites

| Package | Role |
| --- | --- |
| `plggpress` | A static-site generator for Markdown: a typed site config, link checking at build time, and a dev server. This site is built with it. |
| `plgg-md` | A Markdown parser that produces typed data (a syntax tree) and reports failure as `Result`. |
| `plgg-highlight` | Highlights TypeScript, JavaScript and JSON. No dependencies. |
| `plgg-cms` | Dynamic content management paired with plggpress: admin UI, delivery API, auth, media and MCP tools. |

## plggpress

```sh
npm install plggpress
```

Describe the site in `site.config.ts` and add Markdown files.

```text
site.config.ts
content/
  index.md
  guide/
    setup.md
```

| Command | What it does |
| --- | --- |
| `plggpress dev` | Dev server; reloads when files change. |
| `plggpress build --config site.config.ts --contentDir content --outDir dist` | Writes every page as static files. |

`site.config.ts` is validated with `defineSite`. Site name, description, sidebar and language switch are typed data; a mistake stops the build before it starts and names the field at fault.

The build checks every internal link and heading link. A broken link fails the build.

Screens are assembled from [plggmatic](/packages/view/#plggmatic) components, so a site needs no CSS of its own.

Full documentation is on the [plggpress site](https://plggpress.qmu.co.jp/).

## plgg-md

The Markdown parser behind plggpress. Frontmatter, headings, paragraphs, lists, tables, code blocks and quotes become a syntax tree of `Box` unions that can be processed exhaustively with `match`.

## plgg-highlight

Reads a code block's language (`ts`, `tsx`, `js`, `json` and so on), splits the code into tokens and returns `Html` with a class for each kind. Other languages become an escaped `pre` and `code`.

## plgg-cms

Keeps the static pages that plggpress builds and adds editing and management on top. It runs as an always-on server with an admin UI, content search and a delivery API, OIDC sign-in and media management. AI agents can read and write articles over MCP.

## Next

- [AI](/packages/ai/)
