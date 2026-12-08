# plgg-md

Markdown を型付きのデータに変換するパーサーです。フロントマター（先頭の YAML）と本文を `Box` のユニオン型からなる構文木に変換し、さらに [plgg-view](/packages/plgg-view/) の `Html` に描画します。構文エラーは例外ではなく `Result` で返します。[plggpress](/packages/plggpress/) の Markdown 変換はこのパッケージが担っています。

```plgg-flow
node Src at -190 -150 label "Markdown 文字列"
node Fm at 230 -150 label "フロントマター（YAML）"
node Blk at -190 -50 label "parseBlocks"
node Tree at -190 50 label "Block 構文木"
node Hl at 0 150 label "Highlighter"
node Rnd at 0 50 label "HTML 描画"
node Doc at 230 50 label "MarkdownDoc"
Src -> Fm
Src -> Blk "本文"
Blk -> Tree
Tree -> Rnd
Hl -> Rnd "コード"
Fm -> Doc "frontmatter"
Rnd -> Doc "本文の Html"
```

入力文字列はフロントマターと本文に分離されます。本文は `Block` の構文木に変換され、コードブロックに `Highlighter` を適用しながら `Html` へ描画されたうえで、フロントマターや見出し・リンク情報とともに `MarkdownDoc` にまとめられます。

## インストール

```sh
npm install plgg plgg-view plgg-md
```

## 使い方

### HTML に変換する

`renderMarkdown` は、フロントマター・本文の `Html`・見出し一覧・リンク一覧をまとめた `MarkdownDoc` を返します。HTML 文字列が必要な場合は `plgg-view` の `renderToString` に渡します。

```ts
import assert from "node:assert/strict";
import { getOr, pipe } from "plgg";
import { renderToString } from "plgg-view";
import { renderMarkdown } from "plgg-md";

const source = [
  "---",
  "description: A short page",
  "---",
  "# Hello",
  "",
  "Some **bold** text and a [link](/about/).",
].join("\n");

const doc = renderMarkdown(source);
assert.ok(doc.isOk());

assert.equal(
  pipe(doc.content.firstHeading, getOr("")),
  "Hello",
);
assert.equal(
  pipe(doc.content.frontmatter.description, getOr("")),
  "A short page",
);
assert.deepEqual(doc.content.links, ["/about/"]);
assert.deepEqual(doc.content.slugs, ["hello"]);

const html = renderToString(doc.content.body);
assert.match(html, /<strong>bold<\/strong>/);
```

### 構文木を直接扱う

`parseBlocks` は本文をブロック要素の配列に変換します。各ブロックは `Box` であるため、`isHeading` などの型ガードや `match` で種類ごとに処理できます。

```ts
import assert from "node:assert/strict";
import { isHeading, parseBlocks } from "plgg-md";

const blocks = parseBlocks(
  "# Title\n\nA paragraph.\n\n## Section\n",
);
assert.ok(blocks.isOk());

const headings = blocks.content.filter(isHeading);
assert.equal(blocks.content.length, 3);
assert.equal(headings.length, 2);
```

### フロントマターだけを解析する

フロントマターは、意図的に仕様を絞った YAML サブセットとして解析されます。入れ子は 1 段までに制限されており、範囲外の構文は `Err` になります。

```ts
import assert from "node:assert/strict";
import { parseFrontmatter } from "plgg-md";

const ok = parseFrontmatter(
  "---\nlayout: home\ntags: [a, b]\n---\nbody\n",
);
assert.ok(ok.isOk());

const nested = parseFrontmatter(
  "---\nhead: [[meta, x]]\n---\nbody\n",
);
assert.ok(nested.isErr());
```

## 主な API

| 名前 | 説明 |
| --- | --- |
| `renderMarkdown(source)` | Markdown を `MarkdownDoc` に変換（ハイライトなし・リンク変換なし） |
| `renderMarkdownWith(highlighter, resolveLink)` | ハイライターとリンク解決関数を指定して変換 |
| `renderMarkdownWithOptions(options)` | `renderOptions` で作成した設定一式を使って変換 |
| `parseBlocks(source)` | 本文をブロック要素の構文木に変換 |
| `parseFrontmatter(source)` | フロントマターと本文を分離し、フロントマターを解析 |
| `parseYamlSubset(text)` | フロントマター用の YAML サブセットを解析 |
| `mdToHtml(options)` | ブロック配列を `Html` に変換 |
| `renderInline` | インライン要素を `Html` に変換 |
| `isHeading` / `isPara` / `isCodeFence` / `isTable` など | ブロックおよびインライン要素の型ガード |
| `Highlighter` / `plainHighlighter` | コードブロック描画関数の型とハイライトなしの既定実装 |
| `LinkResolver` / `identityResolver` | リンク書き換え関数の型とそのまま返す既定実装 |
| `githubSlugify` / `slugify` | 見出し文字列からアンカー ID を生成 |
| `MarkdownDoc` | `frontmatter`・`firstHeading`・`body`・`links`・`slugs`・`headings` を保持する変換結果 |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。対象は `plggpress` が使用する Markdown のサブセットです。フロントマターの YAML は 1 段の入れ子までに限定されており、`[[a]]` や `{a: [b]}` のような多段ネストは受け付けません。

## 関連

- [plgg-highlight](/packages/plgg-highlight/)
- [plgg-view](/packages/plgg-view/)
- [plggpress](/packages/plggpress/)
