# plgg-highlight

外部依存のないシンタックスハイライトパッケージです。TypeScript・TSX・JavaScript・JSX・JSON のコードをトークンに分割し、種類ごとのクラスを付与した [plgg-view](/packages/plgg-view/) の `Html` を返します。主に [plgg-md](/packages/plgg-md/) の `Highlighter` として利用します。

```plgg-flow
node Code at -236 -170 label "コードと言語名"
node Lang at -60 -170 label "言語の判定"
node Tok at 170 -170 label "tokenize"
node Toks at 170 -90 label "Token[]"
node Plain at -60 30 label "エスケープのみ"
node Html at 170 30 label "Html"
node Md at 170 130 label "plgg-md の Highlighter"
Code -> Lang
Lang -> Tok "対応言語"
Lang -> Plain "未対応"
Tok -> Toks
Toks -> Html "tok-* の span"
Plain -> Html "pre > code"
Html -> Md
```

対応言語のコードは字句解析でトークン列に分割され、種類ごとの `tok-*` クラスを持つ `span` 要素に変換されます。未対応の言語は HTML エスケープのみ適用されます。どちらも `Html` として返り、`asHighlighter()` で `plgg-md` に組み込めます。

## インストール

```sh
npm install plgg plgg-view plgg-md plgg-highlight
```

## 使い方

### Markdown のコードブロックをハイライトする

`asHighlighter()` は `plgg-md` の `Highlighter` を返します。`renderMarkdownWith` に渡すと、コードフェンスの言語名に応じてハイライトを適用します。未対応の言語はエスケープ済みの `pre > code` として出力されます。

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

### 単体で使う

`highlightTs` はコード文字列から直接 `Html` を生成します。`tokenize` はトークンの配列を返し、全トークンの `text` を連結すると元のソース文字列と完全に一致します。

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

`/` が正規表現リテラルか除算演算子かは、直前のトークンの文脈から判定されます。

### 付与される CSS クラス

| クラス | 対象 |
| --- | --- |
| `tok-keyword` | 予約語・キーワード |
| `tok-string` | 文字列リテラル |
| `tok-number` | 数値リテラル |
| `tok-comment` | コメント |
| `tok-punctuation` | 記号・区切り文字 |
| `tok-regex` | 正規表現リテラル |
| `tok-template` | テンプレートリテラル |
| `tok-type` | 型名 |
| `tok-function` | 関数名 |
| `tok-property` | プロパティ名 |
| `tok-constant` | 定数 |
| `tok-macro` | マクロ（Rust） |

識別子と空白などの地の文字にはクラスを付けず、span で包まずにそのまま出力します。また、同じクラスのトークンが隣り合うときは 1 つの span にまとめます。

インラインスタイルで色を直接指定しないため、上記のクラスに対して CSS で配色を定義してください。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `asHighlighter()` | `plgg-md` 用の `Highlighter` を生成 |
| `highlightTs(src)` | TypeScript 系のコードをクラス付きの `pre > code` に変換 |
| `highlightPlain(src)` | HTML エスケープのみの `pre > code` に変換 |
| `tokenize(src)` | コード文字列を `Token`（`kind` と `text`）の配列に分割 |
| `normalizeLang(lang)` | 言語名（`ts`・`tsx`・`js`・`jsx`・`json` など）を解析モードに変換（未対応なら `None`） |
| `TOKEN_LANG_ALIAS` | 言語エイリアスの対応表 |
| `Token` / `TokenKind` | トークン型とトークン種別のユニオン型（`keyword`・`stringKind`・`comment` など） |

## 注意

実験的なパッケージです。対応言語は TypeScript・JavaScript・JSX・TSX・JSON のみです。字句解析器は [plgg-parser](/packages/plgg-parser/) で実装されており、実行時に `typescript` や `highlight.js` などの外部ライブラリは使用しません。

## 関連

- [plgg-md](/packages/plgg-md/)
- [plgg-parser](/packages/plgg-parser/)
- [plgg-view](/packages/plgg-view/)
