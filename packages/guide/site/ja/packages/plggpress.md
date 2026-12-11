# plggpress

Markdown から静的なドキュメントサイトを生成するサイトジェネレーターです。サイトの構成は型付きの設定ファイルで記述し、ビルド時にすべての内部リンクと見出しアンカーを検査します。UI は [plggmatic](/packages/plggmatic/) のコンポーネントで構築されるため、サイトごとに CSS を書く必要はありません。このガイドサイト自体も plggpress でビルドされています。

```plgg-flow
node Cfg at 60 -165 label "site.config.ts"
node Md at -200 -165 label "content/*.md"
node Def at 60 -55 label "defineSite"
node Parse at -200 -55 label "plgg-md"
node Check at -200 55 label "リンクの検査"
node Theme at 60 165 label "plggmatic のコンポーネント"
node Press at 60 55 label "ページの組み立て"
node Out at 250 55 label "静的 HTML"
Cfg -> Def
Def -> Press "SiteConfig"
Md -> Parse
Parse -> Check "リンク一覧"
Check -> Press "すべて有効"
Theme -> Press
Press -> Out
```

`site.config.ts` は `defineSite` で検証されて `SiteConfig` になり、Markdown 原稿は `plgg-md` で解析されて内部リンクが検査されます。両方の検査を通過したものだけが `plggmatic` のコンポーネントで組み立てられ、静的 HTML として出力されます。

## インストール

```sh
npm install plggpress
```

## 使い方

### ファイルの配置

サイト設定を `site.config.ts` に書き、Markdown 原稿をディレクトリに配置します。ファイルのパスがそのまま公開 URL に対応します。

```text
site.config.ts
content/
  index.md          → /
  guide/
    setup.md        → /guide/setup/
```

### サイトの設定

`site.config.ts` では設定オブジェクトを `export default` します。`satisfies SiteConfigInput` を付けておくと、エディター上で型補完と静的チェックが効きます。

### `plggpress-site-config.ts`

```ts
import { type SiteConfigInput } from "plggpress";

const config = {
  title: "My Library",
  description: "My Library のドキュメント",
  base: "/",
  nav: [{ text: "ガイド", link: "/guide/setup/" }],
  sidebar: [
    {
      text: "ガイド",
      items: [
        {
          text: "セットアップ",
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

設定の読み込み時には `defineSite` で実行時検証も行われます。戻り値は `Result` で、成功すれば検証済みの `SiteConfig`、失敗すればどの項目が不正かを示す `InvalidError` が返ります。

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

### CLI コマンド

| コマンド | 内容 |
| --- | --- |
| `plggpress dev` | ライブリロード付きの開発サーバーを起動 |
| `plggpress build --config site.config.ts --contentDir content --outDir dist` | 全ページを検査して静的 HTML を出力 |
| `plggpress serve --config site.config.ts --contentDir content --port 3000` | 同じルーターを使って常駐 HTTP サーバーとして配信 |

```sh
npx plggpress dev --contentDir content
npx plggpress build --config site.config.ts --contentDir content --outDir dist
```

3 つのモードはすべて同じ設定と描画ルーターを共有するため、開発中に確認したページと `build` が出力する HTML は一致します。本番公開には `build` の出力を使用します。

### 内部リンクの検査

ビルド時には、サイト内のすべてのページ間リンクと見出しアンカー（`#` 以降）が検査されます。リンク切れが 1 件でもあればビルドは失敗し、該当ページと対象リンクが報告されます。検査ロジックは純粋関数 `checkLinks` としても公開されています。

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

`pageLinks(route, slugs, links)` は、ページのルートパス、ページ内の見出し ID 一覧、ページ内に記述されたリンク一覧をまとめたデータです。

### ベースパス

サイトを `/docs/` などのサブパス配下で公開する場合は `base` を指定します。内部リンクはすべて `href` で解決され、ベースパスが付与されて `.md` 拡張子が除去されます。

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

## 設定の主な項目

| 項目 | 内容 |
| --- | --- |
| `title`・`description` | サイト名と概要説明 |
| `base` | 公開時のベースパス（既定値は `"/"`） |
| `nav`・`sidebar` | ヘッダーナビゲーションとサイドバーの構成 |
| `sidebarStyle` | サイドバーの表示形式（`plain`・`tree`・`numbered`） |
| `languages` | 多言語切り替えメニューの設定 |
| `social` | GitHub などの外部リンクアイコン |
| `srcExclude` | ビルド対象から除外するパスのパターン |
| `linkIgnore` | リンク検査から除外する URL パターン |
| `keepClasses` | ページに無くても配信する CSS に残すクラス（ビルドの後で差し込む部品のため） |
| `theme`・`appearance` | テーマと外観トークンの上書き |
| `models` | フロントマター（先頭の YAML）のスキーマ定義（ビルド時に検証） |

## 主な API

| 名前 | 内容 |
| --- | --- |
| `defineSite`・`asSiteConfig` | 設定オブジェクトを検証して `SiteConfig` に変換 |
| `SiteConfig`・`SiteConfigInput` | 検証後および検証前のサイト設定の型 |
| `loadConfig` | `site.config.ts` を読み込んで検証 |
| `build` | 静的サイトのビルドを実行 |
| `pressRouter` | `dev`・`serve`・`build` で共有するページ描画ルーター |
| `href`・`isExternalHref` | ベースパス付き URL の解決と外部リンク判定 |
| `checkLinks`・`pageLinks`・`collectPageLinks` | 内部リンクとアンカーの整合性検査 |
| `contentModel`・`bindModel`・`textField`・`numberField`・`booleanField`・`listField`・`groupField` | フロントマターのコンテンツモデル定義 |
| `checkModels` | 各ページのフロントマターをコンテンツモデルで検査 |
| `collectPages` | ディレクトリから Markdown ページを収集 |

## Markdown に図を埋め込む

言語名に `plgg-diagram`（または `plgg-flow`）を指定したコードフェンスは、対話操作できる図として HTML に埋め込まれます。図は [plgg-flow](/packages/plgg-flow/) で描画され、ページ上でパンや視点の回転ができます。JavaScript が無効な環境でも初期状態の SVG とソーステキストを閲覧できます。

````text
```plgg-diagram
diagram orders {
  node cart "カート" { out submit: Order }
  node api "受注 API" { in receive: Order }
  cart.submit -> api.receive "注文を送る"
}
```
````

## 注意

- 実験的なパッケージです。公開 API は変更されることがあります。
- ESM 専用です。
- `plggpress dev` 実行時に環境変数 `OPENAI_API_KEY` を設定すると、音声で原稿を編集する開発補助機能が有効になります。この機能は開発サーバー専用であり、`build` の出力には含まれません。

カスタムブロック（`Part`）や設定の詳細は [plggpress のドキュメント](https://plggpress.qmu.co.jp/)を参照してください。

## 関連

- [plggmatic](/packages/plggmatic/)
- [plgg-view](/packages/plgg-view/)
- [plgg-flow](/packages/plgg-flow/)
