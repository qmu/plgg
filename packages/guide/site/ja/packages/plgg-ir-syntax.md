# plgg-ir-syntax

`plgg-ir` ファミリーの最下層にあたる S 式の構文ライブラリです。ソーステキストを位置情報付きの構文木に変換し、構文木を正規形のテキストに戻します。`entity` や `policy` といった語の意味は扱いません。意味は上の層が与えます。

`plgg-ir` ファミリーは、LLM エージェントが生成する Lisp 風の中間表現を静的に検査するための一連のパッケージです。層の関係は次のとおりです。

```text
plgg ── plgg-parser ── plgg-ir-syntax ── plgg-ir-language ─┬─ plgg-ir-manifest
                                                          ├─ plgg-ir-thesis ── plgg-ir-thesis-proof
                                                          └─ plgg-ir-diagram
```

このパッケージは構文だけを担当します。型、スコープ、語彙の検査は [plgg-ir-language](/packages/plgg-ir-language/) が、具体的な言語（方言）は manifest・thesis・diagram の各パッケージが受け持ちます。

> 実験的なパッケージです。API は変わる可能性があります。

```plgg-flow
node Src at -180 -180 label "ソース文字列"
node Parse at -180 -90 label "parseSexps"
node Err at 50 -90 label "位置つきのエラー"
node Trees at -180 0 label "位置つきの木"
node Print at 30 0 label "printSexps"
node Canon at 214 0 label "正準テキスト"
node Lang at -180 90 label "plgg-ir-language"
Src -> Parse
Parse -> Err "Err"
Parse -> Trees "Ok"
Trees -> Print
Print -> Canon
Trees -> Lang "意味づけ"
```

構文だけを扱う範囲を示しています。木に意味を与えるのは左下の上位層で、このパッケージは読むことと正準の形で書き戻すことだけをします。

## インストール

```sh
npm install plgg plgg-ir-syntax
```

## 使い方

### 読み込んで正規形で印字する

`parseSexps` は `Result` を返します。成功時は構文木の配列です。`printSexps` は決まったレイアウトで印字します。アトムだけのリストは 1 行に収め、それ以外は先頭のアトムを見出しの行に残して、残りの要素を 1 つずつ字下げします。

```ts
import assert from "node:assert/strict";
import { parseSexps, printSexps } from "plgg-ir-syntax";

const parsed = parseSexps(
  '(field name (type string) (validate (required) (length-between 1 200)))',
);

assert.equal(parsed.__tag, "Ok");
if (parsed.__tag === "Ok") {
  assert.equal(
    printSexps(parsed.content),
    [
      "(field name",
      "  (type string)",
      "  (validate",
      "    (required)",
      "    (length-between 1 200)))",
    ].join("\n"),
  );
}
```

### 誤りを診断として受け取る

誤りは例外になりません。安定したコード、重大度、メッセージ、範囲を持つ診断の配列が返ります。診断はソース全体にわたって集められるので、1 回の実行で複数の誤りがわかります。

```ts
import assert from "node:assert/strict";
import { parseSexps } from "plgg-ir-syntax";

const result = parseSexps('(a "b)');

assert.equal(result.__tag, "Err");
if (result.__tag === "Err") {
  assert.deepEqual(
    result.content.map((d) => d.code),
    [
      "syntax.unterminated-string",
      "syntax.unterminated-list",
    ],
  );
  // 範囲は 1 始まりの行と列
  assert.equal(
    result.content[0]?.range.start.column,
    4,
  );
}
```

### 範囲を無視して比べる

構文木の各ノードは `SourceRange` を持ちます。`sexpsEqual` は範囲を無視して構造だけを比べます。印字した結果を読み直しても同じ木になります。

```ts
import assert from "node:assert/strict";
import { parseSexps, printSexps, sexpsEqual } from "plgg-ir-syntax";

const once = parseSexps("(a  b\n  (c 1))");
assert.equal(once.__tag, "Ok");
if (once.__tag === "Ok") {
  const again = parseSexps(
    printSexps(once.content),
  );
  assert.equal(again.__tag, "Ok");
  if (again.__tag === "Ok") {
    assert.ok(
      sexpsEqual(once.content)(again.content),
    );
  }
}
```

## 文法

語彙は閉じています。LLM の書き崩しを、黙って通さずに構文エラーにするためです。

- シンボル：英字、数字、`-+*/<>=!?._`（`length-between`、`>=`、`task.project.client`）
- 数値：`-?digits(.digits)?([eE][+-]?digits)?`。有限でなければなりません。
- 真偽値：`true` / `false`
- 文字列：ダブルクォートで囲みます。エスケープは `\"` `\\` `\n` `\t` `\r` だけです。
- `;` から行末まではコメントです。
- それ以外の文字は `syntax.unexpected-character` になります。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `parseSexps(source)` | ソースを `Result<ReadonlyArray<Sexp>, ReadonlyArray<SyntaxDiagnostic>>` に変換します。 |
| `printSexp` / `printSexps` | 構文木を正規形のテキストに印字します。 |
| `tokenize(source)` | 字句解析器。トークンと字句の診断を返します。 |
| `Sexp` | `SymbolExp` / `StrExp` / `NumExp` / `BoolExp` / `ListExp` の和型。 |
| `symbolExp` / `strExp` / `numExp` / `boolExp` / `listExp` | 各ノードのコンストラクター。 |
| `isSymbolExp` / `isListExp` など | ノードの種類を判定します。 |
| `sexpEquals` / `sexpsEqual` | 範囲を無視して構文木を比べます。 |
| `sexpRange` | ノードの `SourceRange` を取り出します。 |
| `sourcePos` / `sourceRange` | 位置と半開区間の範囲を作ります。 |
| `SyntaxDiagnostic` / `syntaxError` | 構文診断の型とコンストラクター。 |

## 関連

- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plgg-ir-diagram](/packages/plgg-ir-diagram/)
