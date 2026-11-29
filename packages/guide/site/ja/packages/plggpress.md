# plggpress

Markdown から静的なドキュメントサイトを作るジェネレーターです。サイトの構成は型付きの設定ファイルに書き、ビルド時にすべての内部リンクを検査します。画面は [plggmatic](/packages/plggmatic/) の部品で組み立てるので、サイトごとに CSS を書く必要はありません。このサイトも plggpress で作っています。

```plgg-flow
node Cfg at 60 -165 label "site.config.ts"
node Md at -200 -165 label "content/*.md"
node Def at 60 -55 label "defineSite"
node Parse at -200 -55 label "plgg-md"
node Check at -200 55 label "リンクの検査"
node Theme at 60 165 label "plggmatic の部品"
node Press at 60 55 label "ページの組み立て"
node Out at 250 55 label "静的な HTML"
Cfg -> Def
Def -> Press "SiteConfig"
Md -> Parse
Parse -> Check "リンク一覧"
Check -> Press "全て有効"
Theme -> Press
Press -> Out
```

設定は `defineSite` で検証されて `SiteConfig` になり、Markdown は plgg-md で読まれてリンクを検査されます。両方がそろったものだけが、plggmatic の部品で組み立てられ、静的な HTML として出力されます。

## インストール

```sh
npm install plggpress
```

## 使い方

### ファイルの配置

サイトの構成を `site.config.ts` に書き、Markdown のファイルを置きます。ファイルの位置がそのまま URL になります。

```text
site.config.ts
content/
  index.md          → /
  guide/
    setup.md        → /guide/setup/
```

### サイトの設定

`site.config.ts` は、設定のオブジェクトを `export default` で書き出します。型 `SiteConfigInput` を `satisfies` で付けておくと、書いている途中で間違いに気付けます。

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

読み込むときは `defineSite` で検証されます。結果は `Result` で、成功すれば型付きの `SiteConfig` になり、失敗すればどの項目が悪いかを示す `InvalidError` になります。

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

### コマンド

| コマンド | 内容 |
| --- | --- |
| `plggpress dev` | 開発サーバー。ファイルを変えるとブラウザーが再読み込みします。 |
| `plggpress build --config site.config.ts --contentDir content --outDir dist` | すべてのページを静的なファイルに出力します。 |
| `plggpress serve --config site.config.ts --contentDir content --port 3000` | 同じページを、常時動くサーバーとして配信します。 |

```sh
npx plggpress dev --contentDir content
npx plggpress build --config site.config.ts --contentDir content --outDir dist
```

三つのモードは同じ設定と同じ描画の処理を使うので、開発中に見たページとビルドしたページは同じ HTML になります。`dev` は書くためのもので、公開には `build` の出力を使います。

### リンクの検査

ビルドでは、サイト内のすべてのリンクと、見出しへのリンク（`#` 以降）を検査します。リンク切れがあればビルドは失敗し、どのページのどのリンクかを示します。検査の処理は純粋な関数として公開されています。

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

`pageLinks(route, slugs, links)` は、ページの URL、ページ内の見出しの ID、ページに書かれたリンクの組です。

### ベースパス

サイトを `/docs/` のような下の階層で公開するときは、`base` に指定します。内部リンクはすべて `href` を通り、ベースパスが付きます。`.md` の拡張子は取り除かれます。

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
| `title`・`description` | サイトの名前と説明 |
| `base` | 公開するパス |
| `nav`・`sidebar` | 上部のリンクとサイドバーの構成 |
| `sidebarStyle` | サイドバーの表示。`plain`・`tree`・`numbered` |
| `languages` | 言語の切り替え |
| `social` | GitHub などへのリンク |
| `srcExclude` | ビルドしないページの URL のパターン |
| `linkIgnore` | リンクの検査から外す URL のパターン |
| `theme`・`appearance` | 配色と見た目の上書き |
| `models` | 前付け（frontmatter）の型。ビルド時に検査する |

## 主な API

| 名前 | 内容 |
| --- | --- |
| `defineSite`・`asSiteConfig` | 設定を検証して `SiteConfig` にする |
| `SiteConfig`・`SiteConfigInput` | 検証後と検証前の設定の型 |
| `loadConfig` | `site.config.ts` を読み込んで検証する |
| `build` | サイトをビルドする |
| `pressRouter` | ページを描くルーター。`dev`・`serve`・`build` が共有する |
| `href`・`isExternalHref` | ベースパスを付けたリンク、外部リンクの判定 |
| `checkLinks`・`pageLinks`・`collectPageLinks` | リンクの検査 |
| `contentModel`・`bindModel`・`textField`・`numberField`・`booleanField`・`listField`・`groupField` | 前付けの型を宣言する |
| `checkModels` | ページの前付けを型と照らし合わせる |
| `collectPages` | Markdown のファイルを集める |

## Markdown に図を埋め込む

言語名を `plgg-diagram` にしたコードフェンスは、図として HTML に埋め込まれます。図は [plgg-flow](/packages/plgg-flow/) で描かれ、ページ上でパンや回転ができます。JavaScript が無効でも、最初の図と元の文章は読めます。

````text
```plgg-diagram
diagram orders {
  node cart "カート" { out submit: Order }
  node api "受注 API" { in receive: Order }
  cart.submit -> api.receive "注文を送る"
}
```
````

## 制限

- 実験的なパッケージです。API は変わることがあります。
- ESM のみです。
- `plggpress dev` で、環境変数 `OPENAI_API_KEY` を設定すると、音声で文書を編集する機能が加わります。開発時だけの機能で、ビルドの出力には含まれません。

詳しい使い方は [plggpress のドキュメント](https://plggpress.qmu.co.jp/) にあります。

## 関連

- [plggmatic](/packages/plggmatic/)
- [plgg-view](/packages/plgg-view/)
- [plgg-flow](/packages/plgg-flow/)
