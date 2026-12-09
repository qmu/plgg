# plgg-highlight

Syntax highlighting with no dependencies. It tokenizes TypeScript, TSX, JavaScript, JSX and JSON and returns [plgg-view](/packages/plgg-view/) `Html` with a class per token kind. Its main use is as the `Highlighter` for [plgg-md](/packages/plgg-md/).

```plgg-flow
node Code at -224 -170 label "Code + language"
node Lang at -40 -170 label "Language?"
node Tok at 176 -170 label "tokenize"
node Toks at 176 -90 label "Token[]"
node Plain at -40 30 label "Escape only"
node Html at 176 30 label "Html"
node Md at 176 130 label "plgg-md Highlighter"
Code -> Lang
Lang -> Tok "supported"
Lang -> Plain "unsupported"
Tok -> Toks
Toks -> Html "tok-* spans"
Plain -> Html "pre + code"
Html -> Md
```

Code in a supported language is split into tokens, each becoming a classed `span`. Other languages are only escaped. Both end as `Html`, which `asHighlighter` hands to plgg-md.

## Install

```sh
npm install plgg plgg-view plgg-md plgg-highlight
```

## Usage

### Highlighting Markdown code blocks

`asHighlighter()` returns a plgg-md `Highlighter`. Pass it to `renderMarkdownWith` and code blocks are highlighted by their language name. Unsupported languages become an escaped `pre` and `code`.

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

### Using it directly

`highlightTs` builds `Html` straight from a code string. `tokenize` returns the tokens; joined back together they reproduce the input exactly.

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

Whether `/` starts a regex or is a division is decided from the preceding token.

### Classes

| Class | Token |
| --- | --- |
| `tok-keyword` | keyword |
| `tok-string` | string |
| `tok-number` | number |
| `tok-comment` | comment |
| `tok-punctuation` | punctuation |
| `tok-regex` | regular expression |
| `tok-template` | template literal |
| `tok-type` | type name |
| `tok-function` | function name |
| `tok-property` | property name |
| `tok-constant` | constant |
| `tok-macro` | macro (Rust) |

Identifiers and plain text such as whitespace get no class and are written as bare text, with no span. Neighbouring tokens of the same class share one span.

No colors are applied; style these classes with your own CSS.

## Main API

| Name | Description |
| --- | --- |
| `asHighlighter()` | Returns a plgg-md `Highlighter`. |
| `highlightTs(src)` | Renders TypeScript-family code to a classed `pre > code`. |
| `highlightPlain(src)` | Renders an escaped, unclassed `pre > code`. |
| `tokenize(src)` | Splits code into `Token`s (`kind` and `text`). |
| `normalizeLang(lang)` | Maps a language name (`ts`, `tsx`, `js`, `jsx`, `json`, …) to a tokenizer mode; `None` when unsupported. |
| `TOKEN_LANG_ALIAS` | The table of language-name aliases. |
| `Token` / `TokenKind` | A token and the union of its kinds (`keyword`, `stringKind`, `comment`, …). |

## Notes

Experimental. Only the TypeScript family and JSON are supported. The tokenizer is written with [plgg-parser](/packages/plgg-parser/); neither `typescript` nor `highlight.js` is used at runtime.

## Related

- [plgg-md](/packages/plgg-md/)
- [plgg-parser](/packages/plgg-parser/)
- [plgg-view](/packages/plgg-view/)
