# plgg-highlight

依存の無いシンタックスハイライトです。TypeScript・TSX・JavaScript・JSX・JSON のコードを字句に分け、種類ごとのクラスを付けた [plgg-view](/packages/plgg-view/) の `Html` を返します。[plgg-md](/packages/plgg-md/) の `Highlighter` として使うのが主な用途です。

```plgg-flow
node Code at -210 -170 label "コードと言語名"
node Lang at -34 -170 label "言語の判定"
node Tok at 190 -170 label "tokenize"
node Plain at -40 21 label "エスケープのみ"
node Toks at 190 -98 label "Token[]"
node Html at 190 21 label "Html"
node Md at 120 142 label "plgg-md の Highlighter"
Code -> Lang
Lang -> Tok "対応言語"
Lang -> Plain "未対応"
Tok -> Toks
Toks -> Html "tok-* の span"
Plain -> Html "pre と code"
Html -> Md "asHighlighter"
```

対応する言語のコードは字句に分かれ、字句ごとにクラス付きの `span` になります。対応しない言語はエスケープだけされます。どちらも `Html` になり、`asHighlighter` で plgg-md に渡ります。

## インストール

```sh
npm install plgg plgg-view plgg-md plgg-highlight
```

## 使い方

### Markdown のコードブロックに色を付ける

`asHighlighter()` は plgg-md の `Highlighter` を返します。`renderMarkdownWith` に渡すと、コードブロックの言語名を見て色を付けます。対応していない言語は、エスケープしただけの `pre` と `code` になります。

```ts
import assert from "node:assert/strict";
import { renderToString } from "plgg-view";
import { identityResolver, renderMarkdownWith } from "plgg-md";
import { asHighlighter } from "plgg-highlight";

const render = renderMarkdownWith(
  asHighlighter(),
  identityResolver,
);

const fence = "`".repeat(3);
const doc = render(
  [
    fence + "ts",
    "const n: number = 1;",
    fence,
    "",
    fence + "sh",
    "ls <dir>",
    fence,
  ].join("\n"),
);
assert.ok(doc.isOk());

const html = renderToString(doc.content.body);
assert.match(html, /<span class="tok-keyword">const<\/span>/);
assert.match(html, /ls &lt;dir&gt;/);
```

### 単独で使う

`highlightTs` はコードの文字列から直接 `Html` を作ります。`tokenize` は字句の配列を返します。字句をつなぎ直すと、元のコードと完全に一致します。

```ts
import assert from "node:assert/strict";
import { renderToString } from "plgg-view";
import { highlightTs, tokenize } from "plgg-highlight";

const src = "const re = /a+/g; // match";

const joined = tokenize(src)
  .map((t) => t.content.text)
  .join("");
assert.equal(joined, src);

const html = renderToString(highlightTs(src));
assert.match(html, /tok-regex/);
assert.match(html, /tok-comment/);
```

`/` が正規表現か割り算かは、直前の字句から判断します。

### 付くクラス

| クラス | 対象 |
| --- | --- |
| `tok-keyword` | キーワード |
| `tok-string` | 文字列 |
| `tok-number` | 数値 |
| `tok-comment` | コメント |
| `tok-identifier` | 識別子 |
| `tok-punctuation` | 記号 |
| `tok-regex` | 正規表現 |
| `tok-template` | テンプレート文字列 |

色そのものは付けません。これらのクラスに CSS を当ててください。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `asHighlighter()` | plgg-md の `Highlighter` を返します。 |
| `highlightTs(src)` | TypeScript 系のコードを、クラス付きの `pre > code` にします。 |
| `highlightPlain(src)` | エスケープだけをした `pre > code` にします。 |
| `tokenize(src)` | コードを `Token`（`kind` と `text`）の配列にします。 |
| `normalizeLang(lang)` | 言語名（`ts`・`tsx`・`js`・`jsx`・`json` など）を字句解析のモードに変えます。対応外なら `None` です。 |
| `TOKEN_LANG_ALIAS` | 言語名の別名の対応表。 |
| `Token` / `TokenKind` | 字句と、その種類の和（`keyword`・`stringKind`・`comment` など）。 |

## 注意

実験的なパッケージです。対応するのは TypeScript 系と JSON だけです。字句解析は [plgg-parser](/packages/plgg-parser/) で書かれていて、実行時に `typescript` や `highlight.js` は使いません。

## 関連

- [plgg-md](/packages/plgg-md/)
- [plgg-parser](/packages/plgg-parser/)
- [plgg-view](/packages/plgg-view/)
