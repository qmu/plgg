# plgg-cms

[plggpress](/packages/plggpress/) と組み合わせて使う動的なコンテンツ管理パッケージです。公開ページは plggpress と同じ描画方式を保ったまま、コンテンツの全文検索と配信 API、管理画面、OIDC 認証、メディア管理、AI エージェント向けの MCP ツールを追加します。

```plgg-flow
node Cfg at -200 -140 label "site.config.ts"
node Srv at -200 0 label "plgg-cms serve"
node Pages at -10 -160 label "/（公開ページ）"
node Api at -10 -80 label "/api"
node Admin at -10 0 label "/admin"
node Auth at -10 80 label "/auth（OIDC）"
node Mcp at -10 160 label "/mcp（ツール）"
node Idx at 210 -80 label "SQLite インデックス"
node Content at 210 0 label "コンテンツとメディア"
Cfg -> Srv
Srv -> Pages
Srv -> Api
Srv -> Admin
Srv -> Auth
Srv -> Mcp
Api -> Idx "検索"
Admin -> Content "編集"
Mcp -> Content
Content -> Idx "登録"
```

1 つのサーバーが 5 つのパスを提供します。管理画面と MCP ツールで扱うコンテンツは SQLite の検索インデックスに登録され、配信 API はそのインデックスを使って高速に応答します。

## インストール

```sh
npm install plgg-cms plggpress plgg
```

## 使い方

### サーバーを起動する

`plgg-cms serve` は `site.config.ts` を読み込み、常駐する `node:http` サーバーを起動します。以下の 5 つのエンドポイントが単一サーバーで提供されます。

| パス | 内容 |
| --- | --- |
| `/` | `plggpress` と同じルーターで描画する公開ページ |
| `/api` | 読み取り専用のコンテンツ配信 API（`contentApi`） |
| `/admin` | コンテンツ・メディアの管理画面 |
| `/auth` | OIDC による認証エンドポイント |
| `/mcp` | AI エージェント向けの MCP エンドポイント |

```sh
npx plgg-cms serve
```

### コンテンツをインデックスに登録して検索する

検索インデックスは SQLite（`node:sqlite`）上に構築され、原稿からいつでも再作成できます。`openIndex` でインデックスを開き、`registerCollection` でコレクションのスキーマを登録し、`indexDocument` で各ページをインデックスに登録します。ページの本文は [plgg-md](/packages/plgg-md/) のブロック構文木として渡します。

`searchIndex` は SQLite FTS5 による全文検索を実行し、一致したページと見出しセクションを関連度順に返します。LLM の API キーがなくても動作します（FTS5 有効の SQLite が必要なため、以下の例は参照用コードとして記載しています）。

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

`indexDocument` は `contentHash` が前回と同一であれば更新をスキップし、変更されたページだけを再登録します。

### MCP 経由で記事を提供する

`contentTools(db, none())` は、インデックスを参照する MCP ツール群（`search_content`・`get_article`・`list_collections`）を返します。第 2 引数はセマンティック検索用の埋め込み生成関数で、`none()` を渡すと FTS5 全文検索のみで動作します。[plgg-mcp](/packages/plgg-mcp/) の `dispatchMcp` や `handleFrame` も `plgg-cms` から再エクスポートされているため、そのまま MCP サーバーを構築できます。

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

### 一覧取得クエリとスキーマを検証する

配信 API の一覧エンドポイント（`/api/collections/:name`）は、クエリパラメーターを `asListQuery` で検証します。上限を超える値は勝手に丸めず `InvalidError` として返します。また、コレクションのスキーマ定義は `asCollectionSchema` で JSON から復元できます。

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
| `pressServeWeb` / `pressServeWebWithAuth` | 配信アプリケーションの構築（後者は OIDC 認証を含む） |
| `contentApi` | 読み取り専用の配信 API（`/collections`・`/document`・`/search`） |
| `openIndex` / `openDb` | SQLite インデックスのオープン |
| `registerCollection` / `collectionSchema` / `schemaField` | コレクションスキーマとフィールド定義の登録 |
| `indexDocument` / `rebuildIndex` / `removeDocument` | ドキュメントのインデックス登録・再構築・削除 |
| `searchIndex` | FTS5 全文検索による `SearchHit` 一覧の取得 |
| `asListQuery` / `defaultLimit` / `maxLimit` | 一覧クエリ（件数・オフセット・並び順・検索語）の検証 |
| `asCollectionSchema` | JSON からのコレクションスキーマの検証と復元 |
| `getDocument` / `listCollection` / `listCollections` | 個別ドキュメントおよびコレクション一覧の取得 |
| `contentTools` | コンテンツ参照用 MCP ツール一式の生成 |
| `searchContentTool` / `getArticleTool` / `listCollectionsTool` | 個別の MCP ツール定義 |

`plgg-mcp` の公開 API（`Tool`・`dispatchMcp`・`handleFrame`・`runStdioServer` など）もすべて `plgg-cms` からインポートできます。

## 注意

- 実験的なパッケージです。公開 API は変更されることがあります。
- インデックスには `node:sqlite` と FTS5 拡張を使用するため、FTS5 が有効な SQLite を含む Node.js 環境が必要です。
- 依存の向きは単方向です。`plgg-cms` が `plggpress` と `plgg-mcp` に依存し、逆方向の依存はありません。

## 関連

- [plggpress](/packages/plggpress/)
- [plgg-md](/packages/plgg-md/)
- [plgg-mcp](/packages/plgg-mcp/)
- [plgg-sql](/packages/plgg-sql/)
