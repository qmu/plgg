# Publishing and updating Markdown

Rename a heading and the page can render correctly while incoming links to the old heading break. Find the incoming link in its source manuscript, repair it and build again. If editors use browser drafts, first check whether the saved revision actually reached the Markdown source file.

## Find the link a heading change breaks

`plgg-md` derives the body, heading IDs and outgoing links from one manuscript. A repeated heading gets a numbered ID on its second appearance. This example links to the second occurrence and runs the plggpress link check before and after removing one heading.

```ts
import assert from "node:assert/strict";
import { isErr, isOk } from "plgg";
import { renderMarkdown } from "plgg-md";
import { checkLinks, pageLinks } from "plggpress";

const checkEdition = (manual: string, anchor = "returns-1") => {
  const target = renderMarkdown(manual);
  const start = renderMarkdown(
    `[Returns](/manual/#${anchor})`,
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
const revised = "# Manual\n\n## Returns";
const afterEdit = checkEdition(revised);
assert.ok(isErr(afterEdit));
const [failure] =
  afterEdit.content.content.broken;
assert.equal(failure?.source, "/");
assert.equal(failure?.href, "/manual/#returns-1");
assert.equal(failure?.reason, "unknown anchor #returns-1 on /manual/");
assert.ok(isOk(checkEdition(revised, "returns")));
```

Open the page named by `source`, here `/`. If the surviving section is the intended destination, change the fragment to `#returns`. The final assertion verifies the repair. A missing page produces an `unknown route` diagnostic. A surviving page with a missing heading produces `unknown anchor`. If a different section has inherited the old heading ID, the check passes. Read the link text against the new destination when reorganizing headings.

In the site build, `plgg-highlight` colors code, `plgg-md` renders the document, and plggpress arranges the pages and their shared shell. Running `npm run build` in `packages/guide` writes Japanese to `dist/` and English to `dist/en/`. Authors use the same internal paths in both editions, and the English build applies its base. Readers see the edit once the new static files are deployed. [Manuscript checks and site configuration](https://plggpress.qmu.co.jp/en/checks/)

## Find out why a saved draft did not change the source file

Opening the `plgg-cms` editing page displays a form. Pressing Save draft sends the `open` request and creates the draft and its first revision. Autosave needs the draft ID and returns 400 without it. Preview renders Markdown, so a successful preview alone tells you nothing about whether a revision was saved. [Editor and preview tests](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/editing/editorWeb.spec.ts)

Autosave adds a draft revision. When exporting a submitted draft, the CMS compares the hash recorded when editing began with the hash of the current source file. [Concurrent source change in the publish tests](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/content/Editing/usecase/publishDraft.spec.ts)

The web form opens a new article with a base hash of `None`. A file appearing at that path before export creates a conflict. For an existing article, the following example passes its base hash `v1` to `openDraft`. It saves and submits a revision in an in-memory SQLite database. The export writes to a Map so you can inspect the path and body. Change only the hash read just before export.

```ts
import assert from "node:assert/strict";
import { ok, some } from "plgg";
import {
  autosave, openDraft, openDraftStore, publishDraft, submitDraft,
} from "plgg-cms";

const db = await openDraftStore(":memory:");
assert.ok(db.isOk());
const clock = () => 1000;
const exportAt = async (hash: string) => {
  const opened = await openDraft(db.content, clock)(
    "manual.md", "editor", some("v1"), "# First",
  );
  assert.ok(opened.isOk());
  const id = opened.content.id;
  const saved = await autosave(db.content, clock)(id, "editor", "# Revised");
  assert.ok(saved.isOk());
  const submitted = await submitDraft(db.content, clock)(id, "editor");
  assert.ok(submitted.isOk());

  const files = new Map<string, string>();
  const result = await publishDraft(db.content, {
    currentHash: async () => some(hash),
    writeSource: async (path, body) => {
      files.set(path, body);
      return ok(null);
    },
  }, clock)(id);
  assert.ok(result.isOk());
  return { outcome: result.content, writes: [...files] };
};

assert.deepEqual(await exportAt("v1"), {
  outcome: "exported", writes: [["manual.md", "# Revised"]],
});
assert.deepEqual(await exportAt("v2"), {
  outcome: "conflicted", writes: [],
});
```

A conflict also comes back as `Ok`. Inspect its payload. After `exported`, build and deploy the static site. After `conflicted`, read the current source, open a new draft against that version, merge in the saved edits and submit it. Retrying against the old hash produces the same conflict.

When an edit is refused, identify which check failed. `plgg-auth` handles login and the CMS checks the session and permissions. In the editor tests, an anonymous edit receives 401 and a session-backed edit without a valid CSRF check receives 403. For tool calls, `plgg-mcp` handles the tool name and arguments. The CMS decides whether to authorize a write. A caller lacking write scope receives a JSON-RPC error, so inspect the RPC result when confirming an update through that interface. [CMS tool write checks](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/mcp/mcpAuth.ts)
