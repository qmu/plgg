# plgg-md

Markdown を型付きのデータに変えるパーサーです。前付け（frontmatter）と本文を、`Box` の和でできた構文木にし、さらに [plgg-view](/packages/plgg-view/) の `Html` に変換します。失敗は例外ではなく `Result` で返します。[plggpress](/packages/plggpress/) の Markdown の処理はこのパッケージが担っています。

```plgg-flow
node Src at -190 -150 label "Markdown の文字列"
node Fm at 230 -150 label "前付け（YAML）"
node Blk at -190 -50 label "parseBlocks"
node Tree at -190 50 label "Block の構文木"
node Hl at 0 150 label "Highlighter"
node Rnd at 0 50 label "描画"
node Doc at 250 50 label "MarkdownDoc"
Src -> Fm
Src -> Blk "本文"
Blk -> Tree
Tree -> Rnd
Hl -> Rnd "コード"
Fm -> Doc "frontmatter"
Rnd -> Doc "本文の Html"
```

文字列は前付けと本文に分かれます。本文は `Block` の構文木になり、コードブロックだけ `Highlighter` を通して `Html` に描画され、前付けと一緒に `MarkdownDoc` にまとまります。

## インストール

```sh
npm install plgg plgg-view plgg-md
```

## 使い方

### HTML に変換する

`renderMarkdown` は、前付け・本文の `Html`・見出しの一覧・リンクの一覧をまとめた `MarkdownDoc` を返します。HTML の文字列が必要なら、plgg-view の `renderToString` を使います。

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

### 構文木を扱う

`parseBlocks` は本文をブロックの配列にします。各ブロックは `Box` なので、`isHeading` などの判定関数や `match` で種類ごとに処理できます。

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

### 前付けだけを読む

前付けは、意図的に範囲を絞った YAML のサブセットとして解析します。入れ子は 1 段までです。範囲を外れた入力は `Err` になります。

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
| `renderMarkdown(source)` | Markdown を `MarkdownDoc` に変換します。コードはハイライトせず、リンクもそのままです。 |
| `renderMarkdownWith(highlighter, resolveLink)` | ハイライターとリンクの変換関数を差し替えて変換します。 |
| `renderMarkdownWithOptions(options)` | `renderOptions` で作った設定一式で変換します。 |
| `parseBlocks(source)` | 本文をブロックの構文木にします。 |
| `parseFrontmatter(source)` | 前付けと本文を分け、前付けを解析します。 |
| `parseYamlSubset(text)` | 前付けに使う YAML のサブセットを解析します。 |
| `mdToHtml(options)` | ブロックの配列を `Html` に変換します。 |
| `renderInline` | インラインの要素を `Html` に変換します。 |
| `isHeading` / `isPara` / `isCodeFence` / `isTable` など | ブロックやインラインの種類を判定します。 |
| `Highlighter` / `plainHighlighter` | コードブロックの描画を差し替える型と、ハイライトしない既定の実装。 |
| `LinkResolver` / `identityResolver` | リンクの書き換えを差し替える型と、何もしない既定の実装。 |
| `githubSlugify` / `slugify` | 見出しからアンカー名を作ります。 |
| `MarkdownDoc` | `frontmatter`・`firstHeading`・`body`・`links`・`slugs`・`headings` を持つ変換結果。 |

## 注意

実験的なパッケージです。対応するのは plggpress が使う Markdown のサブセットです。前付けの YAML は 1 段の入れ子までで、`[[a]]` や `{a: [b]}` のような入れ子の入れ子は受け付けません。VitePress の `head:` のようなリストのリストは、名前付きのスカラーとして書いてください。

## 関連

- [plgg-highlight](/packages/plgg-highlight/)
- [plgg-view](/packages/plgg-view/)
- [plggpress](/packages/plggpress/)
