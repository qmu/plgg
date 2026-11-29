# plgg-cms

[plggpress](/packages/plggpress/) と組み合わせる、動的なコンテンツ管理の部分です。公開するページは plggpress が作った静的なページのまま、コンテンツの検索と配信 API、管理画面、OIDC による認証、メディアの管理、MCP のツールを加えます。

```plgg-flow
node Cfg at -200 -140 label "site.config.ts"
node Srv at -200 0 label "plgg-cms serve"
node Pages at -10 -160 label "/ ページ"
node Api at -10 -80 label "/api"
node Admin at -10 0 label "/admin"
node Auth at -10 80 label "/auth（OIDC）"
node Mcp at -10 160 label "/mcp"
node Idx at 210 -80 label "SQLite の索引"
node Content at 210 80 label "コンテンツとメディア"
Cfg -> Srv
Srv -> Pages
Srv -> Api
Srv -> Admin
Srv -> Auth
Srv -> Mcp
Api -> Idx "検索"
Admin -> Content "編集"
Mcp -> Content "ツール"
Content -> Idx "索引"
```

一つのサーバーが五つのパスを受け持ちます。管理画面と MCP はコンテンツを扱い、コンテンツは SQLite の索引に入り、配信 API はその索引を検索します。

## インストール

```sh
npm install plgg-cms plggpress plgg
```

## 使い方

### サーバーを起動する

`plgg-cms serve` は `site.config.ts` を読み込み、常時動く `node:http` のサーバーを起動します。次のパスを 1 つのサーバーで提供します。

| パス | 内容 |
| --- | --- |
| `/` | plggpress と同じ方法で描画したページ |
| `/api` | 読み取り専用の配信 API（`contentApi`） |
| `/admin` | 管理画面 |
| `/auth` | OIDC による認証 |
| `/mcp` | AI のエージェント向けの MCP |

```sh
npx plgg-cms serve
```

### コンテンツを索引して検索する

コンテンツの索引は SQLite（`node:sqlite`）の中にあり、いつでも作り直せます。`openIndex` で索引を開き、`registerCollection` でコレクションの項目を登録し、`indexDocument` でページを追加します。ページの本文は [plgg-md](/packages/plgg-md/) の構文木で渡します。

`searchIndex` は全文検索（SQLite の FTS5）で、一致したページと、一致した節の見出しを関連の高い順に返します。LLM の API キーがなくても動きます。FTS5 を含む SQLite が必要なので、このコードはここでは実行しません。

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
            para("kangaroo の話"),
          ],
          contentHash: "h-a",
          updatedAt: "2026-01-01T00:00:00Z",
        }),
      () => searchIndex(db)("kangaroo", 10),
    ),
);
// hits: Result<ReadonlyArray<SearchHit>, ...>
```

`indexDocument` は `contentHash` が前と同じなら何もしません。変わったページだけを書き直します。

### MCP で記事を読ませる

`contentTools(db, none())` は、索引を読む MCP のツール（`search_content`・`get_article`・`list_collections`）の一覧を返します。2 つ目の引数は意味検索に使う埋め込みの関数で、`none()` なら全文検索だけで動きます。[plgg-mcp](/packages/plgg-mcp/) の `dispatchMcp` と `handleFrame` は plgg-cms からも使えるので、そのまま MCP サーバーにできます。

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

### 一覧の条件を検証する

配信 API の一覧（`/api/collections/:name`）は、URL の検索パラメーターを `asListQuery` で検証します。範囲外の値は既定値に置き換えず、`InvalidError` として返します。コレクションの定義は `asCollectionSchema` で JSON から読み戻せます。どちらもデータベースを使わないので、そのまま実行できます。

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

## 主な API

| 名前 | 内容 |
| --- | --- |
| `pressServeWeb` / `pressServeWebWithAuth` | 配信するアプリを組み立てます。後者は OIDC の認証を加えます。 |
| `contentApi` | 読み取り専用の配信 API（`/collections`・`/document`・`/search`）。 |
| `openIndex` / `openDb` | SQLite の索引を開きます。 |
| `registerCollection` / `collectionSchema` / `schemaField` | コレクションとその項目を登録します。 |
| `indexDocument` / `rebuildIndex` / `removeDocument` | ページを索引に追加、作り直し、削除します。 |
| `searchIndex` | 全文検索で `SearchHit` の一覧を返します。 |
| `asListQuery` / `defaultLimit` / `maxLimit` | 一覧の条件（件数、位置、並び順、検索語）を検証します。 |
| `asCollectionSchema` | JSON からコレクションの定義を読み戻します。 |
| `getDocument` / `listCollection` / `listCollections` | ページの取得、コレクションの一覧と中身。 |
| `contentTools` | 索引を読む MCP のツールの一覧。 |
| `searchContentTool` / `getArticleTool` / `listCollectionsTool` | 個々の MCP のツール。 |

plgg-mcp の公開 API（`Tool`・`dispatchMcp`・`handleFrame`・`runStdioServer` など）もすべて plgg-cms から使えます。

## 注意

- 実験的なパッケージです。公開 API は変わることがあります。
- 索引に `node:sqlite` と FTS5 を使います。FTS5 を含む SQLite を持つ Node.js が必要です。
- 依存の向きは一方向です。plgg-cms は plggpress と plgg-mcp に依存し、その逆はありません。

## 関連

- [plggpress](/packages/plggpress/)
- [plgg-md](/packages/plgg-md/)
- [plgg-mcp](/packages/plgg-mcp/)
- [plgg-sql](/packages/plgg-sql/)
