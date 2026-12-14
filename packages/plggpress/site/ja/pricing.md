# 料金データの公開

`site.config.ts` のデフォルトエクスポートにコレクションを1つ追加します。`packages/plggpress/fixtures/pricing` に架空の料金表の例があります。

```ts
data: {
  name: "ai-pricing",
  schema: "Plan",
  openapi: "data/openapi.json",
},
```

ファイルは設定ファイルのあるディレクトリを基準に探します。`build` を直接呼ぶ場合は、このディレクトリを `configDir` に指定します。データは静的アセットの外に置き、生成先の `/api/` と `/data/` は空けてください。データを更新したら静的サイトをビルドします。

## ファイルと検証

OpenAPI 3.1 の JSON に `info.title`、`info.version`、`components.schemas.Plan` を定義します。スキーマは1つです。`paths` は空にするか省略します。`type: object`、`additionalProperties: false`、`properties`、`required` を指定します。各項目には文字列、安全な範囲の整数、同じ型の列挙値、整数の下限、文字列の形式 `date` と `uri` が使えます。未対応のキーワード、参照、スキーマの合成はエラーになります。

プランごとに `data/ai-pricing/<id>.json` を作ります。コレクション名とプラン ID には英小文字と数字を使い、語をハイフン1つで区切ります。ID は一意にし、ファイル名と一致させます。上限は200件、1件8 KiB、スキーマファイル128 KiBです。

```json
{
  "id": "orbit-team",
  "provider": "Orbit",
  "name": "Team",
  "monthlyPriceMinor": 2499,
  "currency": "USD",
  "billingUnit": "per-seat",
  "seats": 3,
  "asOf": "2026-12-02",
  "sourceUrl": "https://orbit.example/pricing"
}
```

9項目すべてを必須にします。確認日には `format: date` を指定し、出典には HTTP または HTTPS の URL を使います。負の金額や小数はエラーです。検証は前回の出力を消す前に行います。エラーに表示されたファイルと JSON Pointer を確認して修正します。

## 月額の集計

`/api/data/ai-pricing.json` の `items` と接続済みアカウントをプラン ID で照合します。`flat` は `seats` を1にし、アカウントごとに月額を1回加算します。`per-seat` は利用席数と最低席数 `seats` の大きい方を単価に掛けます。上の例で2席使う場合は月額7,497セントです。USD はセント、JPY は円で別々に合計します。ID の欠落や重複、料金不明の場合は集計を止めます。0 は無料を表します。

合計と一緒に `revision` を保存し、再利用時に取得し直して照合します。これは ID 順に並べ、各レコードのキーを整列した JSON 配列の SHA-256 です。外側のメタデータは含みません。一覧の確認日は各レコードの最新日なので、鮮度はプランごとに確認してください。過去の集計に使う場合はレスポンスを保存します。

## 公開先

一覧は `/data/ai-pricing/`、詳細はその下の `<id>/` です。コレクションと各プランの JSON と Markdown は `/api/data/` に出力します。具体的な URL とスキーマは `/api/openapi.json` で確認できます。各 URL にサイトのベースパスが付きます。

`/api/pages.json` はホームとシートを含む公開対象の Markdown ページ一覧です。ルートは `/api/pages/index.json` と `/api/pages/index.md` になり、下層ページは階層を保ちます。Markdown からはフロントマターを除き、JSON にはそのうちレイアウトと説明を載せます。両方にソースの除外指定と CMS の公開設定（`draft`、`private`、`hidden`、`public`、`published`、`visibility`、`status`）が適用されます。HTML も除外するには `srcExclude` を使います。

データはルート版だけで有効にします。最終出力に対して `plgg-cms mcp-rows` を実行し、結果を `docsWorker` に渡します。エッジ版ではコレクション一覧、レコード概要の一覧、コレクション別検索、`get_article` による詳細取得が使えます。件数指定は記事だけを数えます。データを含むバンドルの上限は4 MiBです。SQLite 版のツールは従来どおりです。
