# Publishing and updating Markdown

Rename a heading and the page can render correctly while incoming links to the old heading break. Rendering a single document and checking the published site answer different questions. If editors also need to change published content from a browser, those edits need a persistent home.

## Find the link a heading change breaks

`plgg-md` derives the body, heading IDs and outgoing links from one manuscript. A repeated heading gets a numbered ID on its second appearance. This example links to the second occurrence and runs the plggpress link check before and after removing one heading.

```ts
import assert from "node:assert/strict";
import { isErr, isOk } from "plgg";
import { renderMarkdown } from "plgg-md";
import { checkLinks, pageLinks } from "plggpress";

const checkEdition = (manual: string) => {
  const target = renderMarkdown(manual);
  const start = renderMarkdown(
    "[Returns](/manual/#returns-1)",
  );
  assert.ok(isOk(start));
  assert.ok(isOk(target));
  return checkLinks("/")([
    pageLinks(
      "/",
      start.content.slugs,
      start.content.links,
    ),
    pageLinks(
      "/manual/",
      target.content.slugs,
      target.content.links,
    ),
  ]);
};

const twice =
  "# Manual\n\n## Returns\n\n## Returns";
assert.ok(isOk(checkEdition(twice)));
const afterEdit = checkEdition(
  "# Manual\n\n## Returns",
);
assert.ok(isErr(afterEdit));
const [failure] =
  afterEdit.content.content.broken;
assert.equal(failure?.source, "/");
assert.equal(failure?.href, "/manual/#returns-1");
```

The source to repair is `/`, the page that contains the link. A missing page produces an `unknown route` diagnostic. A surviving page with a missing heading produces `unknown anchor`. If a different section has inherited the old heading ID, the check passes. Read the link text against the new destination when reorganizing headings.

In the site build, `plgg-highlight` colors code, `plgg-md` renders the document, and plggpress arranges the pages and their shared shell. Running `npm run build` in `packages/guide` writes Japanese to `dist/` and English to `dist/en/`. Authors use the same internal paths in both editions, and the English build applies its base. Readers see the edit once the new static files are deployed. [Manuscript checks and site configuration](https://plggpress.qmu.co.jp/en/checks/)

## When edits need to survive a request

A static publishing team can edit source files and schedule a build. If editors sign in, open drafts, save and preview in a browser, generated HTML alone cannot carry changes from one request to the next. Opening a draft in the `plgg-cms` editor creates its first revision. Autosave needs the draft ID and returns 400 without it. Preview renders Markdown, so a successful preview alone tells you nothing about whether a revision was saved. [Editor and preview tests](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/editing/editorWeb.spec.ts)

If a save succeeds but the published source stays the same, inspect the draft state. Autosave adds a draft revision. When exporting a submitted draft, the CMS compares the hash of its original base with the current file. An intervening edit leaves the draft `conflicted` and the file untouched. The editor can then reconcile the changes before exporting again. [Concurrent source change in the publish tests](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/content/Editing/usecase/publishDraft.spec.ts)

When an edit is refused, identify which check failed. `plgg-auth` handles login and the CMS checks the session and permissions. In the editor tests, an anonymous edit receives 401 and a session-backed edit without a valid CSRF check receives 403. For tool calls, `plgg-mcp` handles the tool name and arguments. The CMS decides whether to authorize a write. A caller lacking write scope receives a JSON-RPC error, so inspect the RPC result when confirming an update through that interface. [CMS tool write checks](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/mcp/mcpAuth.ts)
