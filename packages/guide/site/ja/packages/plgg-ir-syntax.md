# plgg-ir-syntax

`plgg-ir` ファミリーの最下層にあたる S 式の構文ライブラリです。ソーステキストを位置情報付きの構文木に変換し、構文木を正規形テキストへ書き戻します。`entity` や `policy` といった予約語の意味は解釈せず、意味付けは上位のパッケージに委ねます。

`plgg-ir` ファミリーは、LLM エージェントが生成する Lisp 風の中間表現（IR）を静的検査するための一連のパッケージです。層構造は次のとおりです。

```text
plgg ── plgg-parser ── plgg-ir-syntax ── plgg-ir-language ─┬─ plgg-ir-manifest
                                                          ├─ plgg-ir-thesis ── plgg-ir-thesis-proof
                                                          └─ plgg-ir-diagram
```

このパッケージは構文解析と整形のみを担当します。型・スコープ・語彙の検査は [plgg-ir-language](/packages/plgg-ir-language/) が、具体的なドメイン言語（方言）は `manifest`・`thesis`・`diagram` の各パッケージが担います。

```plgg-flow
node Src at -180 -180 label "ソース文字列"
node Parse at -180 -90 label "parseSexps"
node Err at 50 -90 label "位置情報付き診断"
node Trees at -180 0 label "位置情報付き構文木"
node Print at 30 0 label "printSexps"
node Canon at 214 0 label "正規形テキスト"
node Lang at -180 90 label "plgg-ir-language"
Src -> Parse
Parse -> Err "Err"
Parse -> Trees "Ok"
Trees -> Print
Print -> Canon
Trees -> Lang "意味解析"
```

`parseSexps` でソース文字列を位置情報付きの構文木に変換し、`printSexps` で正規形テキストへ整形します。構文木への意味付けや型検査は下流の `plgg-ir-language` が行います。

## インストール

```sh
npm install plgg plgg-ir-syntax
```

## 使い方

### 構文解析して正規形テキストに出力する

`parseSexps` は `Result` を返し、成功時は構文木の配列が得られます。`printSexps` は決定的なレイアウト規則で整形します。アトムのみのリストは 1 行に収め、入れ子を含むリストは先頭アトムを見出し行に残して後続の要素を 1 つずつ字下げします。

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

### 構文エラーを診断データとして受け取る

構文エラーは例外を投げず、安定したエラーコード・重大度・メッセージ・ソース範囲を持つ診断オブジェクトの配列として `Err` で返ります。ソース全体を走査して診断を集めるため、1 回の実行で複数の構文エラーを検出できます。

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
  // 範囲は 1 始まりの行番号と列番号
  assert.equal(
    result.content[0]?.range.start.column,
    4,
  );
}
```

### ソース範囲を無視して構造を比較する

構文木の各ノードは `SourceRange` を保持します。`sexpsEqual` は位置範囲を無視して構文構造のみを比較します。`printSexps` で正規形テキストに出力して再度 `parseSexps` に通しても、同じ構造の木が得られます。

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

## 文法仕様

字句仕様は意図的に閉じられています。LLM による記法の逸脱（未定義の構文や表記揺れ）を暗黙に許容せず、構文エラーとして即座に検出するためです。

- シンボル：英字、数字、`-+*/<>=!?._`（例：`length-between`、`>=`、`task.project.client`）
- 数値：`-?digits(.digits)?([eE][+-]?digits)?`（有限値のみ）
- 真偽値：`true` / `false`
- 文字列：ダブルクォート囲み（エスケープシーケンスは `\"`・`\\`・`\n`・`\t`・`\r` のみ）
- コメント：`;` から行末まで
- 上記以外の文字：`syntax.unexpected-character` として報告

## 主な API

| 名前 | 説明 |
| --- | --- |
| `parseSexps(source)` | ソース文字列を解析し、`Result<ReadonlyArray<Sexp>, ReadonlyArray<SyntaxDiagnostic>>` を返す |
| `printSexp` / `printSexps` | 構文木を正規形テキストに変換 |
| `tokenize(source)` | 字句解析を実行し、トークン列と字句診断を返す |
| `Sexp` | `SymbolExp`・`StrExp`・`NumExp`・`BoolExp`・`ListExp` のユニオン型 |
| `symbolExp` / `strExp` / `numExp` / `boolExp` / `listExp` | 各構文木ノードのコンストラクター |
| `isSymbolExp` / `isListExp` など | 各ノード種別の型ガード |
| `sexpEquals` / `sexpsEqual` | ソース範囲を無視した構文木の構造比較 |
| `sexpRange` | ノードから `SourceRange` を取得 |
| `sourcePos` / `sourceRange` | 行・列位置および半開区間の範囲を生成 |
| `SyntaxDiagnostic` / `syntaxError` | 構文診断の型とコンストラクター |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

## 関連

- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plgg-ir-diagram](/packages/plgg-ir-diagram/)
