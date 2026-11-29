# plgg-cms

The dynamic content-management half that pairs with [plggpress](/packages/plggpress/). Published pages stay the static pages plggpress builds; plgg-cms adds content search and a delivery API, an admin UI, OIDC authentication, media management, and MCP tools.

```plgg-flow
node Cfg at -200 -140 label "site.config.ts"
node Srv at -200 0 label "plgg-cms serve"
node Pages at -10 -160 label "/ pages"
node Api at -10 -80 label "/api"
node Admin at -10 0 label "/admin"
node Auth at -10 80 label "/auth (OIDC)"
node Mcp at -10 160 label "/mcp"
node Idx at 210 -80 label "SQLite index"
node Content at 210 80 label "Content and media"
Cfg -> Srv
Srv -> Pages
Srv -> Api
Srv -> Admin
Srv -> Auth
Srv -> Mcp
Api -> Idx "search"
Admin -> Content "edit"
Mcp -> Content "tools"
Content -> Idx "index"
```

One server owns five paths. The admin UI and MCP work on the content, the content feeds the SQLite index, and the delivery API searches that index.

## Install

```sh
npm install plgg-cms plggpress plgg
```

## Usage

### Start the server

`plgg-cms serve` loads `site.config.ts` and starts a persistent `node:http` server. One server provides these paths:

| Path | Description |
| --- | --- |
| `/` | Pages rendered the same way plggpress renders them |
| `/api` | The read-only delivery API (`contentApi`) |
| `/admin` | The admin UI |
| `/auth` | OIDC authentication |
| `/mcp` | MCP for AI agents |

```sh
npx plgg-cms serve
```

### Index and search content

The content index lives in SQLite (`node:sqlite`) and can be rebuilt at any time. Open it with `openIndex`, register a collection's fields with `registerCollection`, and add pages with `indexDocument`. Page bodies are passed as [plgg-md](/packages/plgg-md/) syntax trees.

`searchIndex` is full-text search (SQLite FTS5). It returns the matching pages, with the heading of the matching section, most relevant first. It works without an LLM API key. It needs a SQLite build with FTS5, so this code is not run here.

```text
import { ok, proc, some } from "plgg";
import { heading, para } from "plgg-md";
import { type Db, collectionSchema, indexDocument, openIndex,
  registerCollection, schemaField, searchIndex } from "plgg-cms";

const hits = await proc(
  openIndex("content.db"),
  (db: Db) =>
    proc(
      registerCollection(db)(
        collectionSchema("blog", [
          schemaField("draft", "boolean", true),
        ]),
      ),
      () =>
        indexDocument(db)({
          collection: "blog",
          path: "/blog/a",
          title: some("Alpha"),
          attributesJson: '{"draft":false}',
          blocks: [
            heading(1, "Alpha"),
            para("A story about a kangaroo"),
          ],
          contentHash: "h-a",
          updatedAt: "2026-01-01T00:00:00Z",
        }),
      () => searchIndex(db)("kangaroo", 10),
    ),
);
// hits: Result<ReadonlyArray<SearchHit>, ...>
```

`indexDocument` does nothing when `contentHash` is unchanged; only changed pages are rewritten.

### Let agents read articles over MCP

`contentTools(db, none())` returns the MCP tools that read the index (`search_content`, `get_article`, `list_collections`). The second argument is an embedding function for semantic search; with `none()` only full-text search is used. plgg-cms also exports [plgg-mcp](/packages/plgg-mcp/)'s `dispatchMcp` and `handleFrame`, so the tools become an MCP server directly.

```text
const handle = handleFrame(
  dispatchMcp(contentTools(db, none()), {
    name: "blog",
    version: "1.0.0",
  }),
);
await handle(
  '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_content","arguments":{"query":"kangaroo"}}}',
);
```

### Validate list queries

The delivery API's list endpoint (`/api/collections/:name`) validates URL query parameters with `asListQuery`. An out-of-range value is returned as an `InvalidError` rather than replaced by a default. A collection definition can be read back from JSON with `asCollectionSchema`. Neither touches a database, so this runs as is.

```ts
import assert from "node:assert/strict";
import { isErr, isOk, isNone } from "plgg";
import { asCollectionSchema, asListQuery, collectionSchema,
  defaultLimit, schemaField } from "plgg-cms";

const query = asListQuery({
  orderBy: "title",
  order: "asc",
});
assert.ok(isOk(query));
if (isOk(query)) {
  assert.equal(query.content.limit, defaultLimit);
  assert.equal(query.content.orderBy, "title");
  assert.ok(isNone(query.content.q));
}

assert.ok(isErr(asListQuery({ limit: "500" })));

const blog = collectionSchema("blog", [
  schemaField("draft", "boolean", true),
]);
const decoded = asCollectionSchema(
  JSON.parse(JSON.stringify(blog)),
);
assert.ok(isOk(decoded));
if (isOk(decoded)) {
  assert.deepEqual(decoded.content, blog);
}
```

## Main API

| Name | Description |
| --- | --- |
| `pressServeWeb` / `pressServeWebWithAuth` | Assemble the served app. The latter adds OIDC authentication. |
| `contentApi` | The read-only delivery API (`/collections`, `/document`, `/search`). |
| `openIndex` / `openDb` | Open the SQLite index. |
| `registerCollection` / `collectionSchema` / `schemaField` | Register a collection and its fields. |
| `indexDocument` / `rebuildIndex` / `removeDocument` | Add, rebuild, or remove pages in the index. |
| `searchIndex` | Full-text search returning `SearchHit`s. |
| `asListQuery` / `defaultLimit` / `maxLimit` | Validate list conditions (limit, offset, order, search term). |
| `asCollectionSchema` | Read a collection definition back from JSON. |
| `getDocument` / `listCollection` / `listCollections` | Fetch a page; list collections and their contents. |
| `contentTools` | The MCP tools that read the index. |
| `searchContentTool` / `getArticleTool` / `listCollectionsTool` | The individual MCP tools. |

The whole public API of plgg-mcp (`Tool`, `dispatchMcp`, `handleFrame`, `runStdioServer`, and so on) is also exported from plgg-cms.

## Notes

- Experimental. The public API may change.
- The index uses `node:sqlite` with FTS5. You need a Node.js whose SQLite includes FTS5.
- Dependencies go one way: plgg-cms depends on plggpress and plgg-mcp, never the reverse.

## Related

- [plggpress](/packages/plggpress/)
- [plgg-md](/packages/plgg-md/)
- [plgg-mcp](/packages/plgg-mcp/)
- [plgg-sql](/packages/plgg-sql/)
