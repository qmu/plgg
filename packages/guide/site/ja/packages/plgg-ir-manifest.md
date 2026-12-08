# plgg-ir-manifest

Domain Manifest を記述するための方言パッケージです。LLM エージェントが出力する型付きの Lisp 風マニフェスト（エンティティ、フィールド、リレーション、集約、ビュー、アクション、派生値）を静的検査し、決定的な正規形 IR を返します。`plggmatic` などの上位レイヤーはこの正規形 IR を解釈して動作します。

[plgg-ir-syntax](/packages/plgg-ir-syntax/) で S 式を読み込み、[plgg-ir-language](/packages/plgg-ir-language/) の基盤で型とスコープを検査します。このパッケージが定義するのは業務ドメインと Web システム向けの語彙および整合性規則です。同じ基盤の上に、論証構造を扱う [plgg-ir-thesis](/packages/plgg-ir-thesis/) と図表を扱う [plgg-ir-diagram](/packages/plgg-ir-diagram/) があります。

```text
plgg-ir-syntax ── plgg-ir-language ── plgg-ir-manifest
```

```plgg-flow
node Src at -250 -170 label "マニフェスト"
node Parse at -250 -90 label "plgg-ir-syntax"
node Check at -250 -10 label "語彙と検査規則"
node Diag at -250 70 label "SemDiagnostic"
node Module at -40 -10 label "module（解決済みモデル）"
node Canon at -40 70 label "canonical（正規形テキスト）"
node Use at 184 30 label "plggmatic など"
Src -> Parse
Parse -> Check step
Check -> Diag "Err"
Check -> Module "Ok"
Check -> Canon
Module -> Use
Canon -> Use
```

`compileManifest` の処理の流れです。検査を通過すると解決済みのドメインモデル `module` と正規形テキスト `canonical` が同時に返り、不整合がある場合は位置情報付きの `SemDiagnostic` 配列が `Err` で返ります。

## インストール

```sh
npm install plgg plgg-ir-syntax plgg-ir-language plgg-ir-manifest
```

## 使い方

### マニフェストをコンパイルする

ルートフォームは `(plgg-ir 1 (module ...))` です。`compileManifest` は `Result<{ module, canonical }, ReadonlyArray<SemDiagnostic>>` を返します。正規形テキスト `canonical` ではエンティティやフィールドが辞書順に整列されるため、宣言順が異なっていても同じ意味のマニフェストは同一のテキストに正規化されます。

```ts
import assert from "node:assert/strict";
import { compileManifest } from "plgg-ir-manifest";

const result = compileManifest(`
(plgg-ir 1
  (module shop
    (entity order
      (field total (type (money JPY)))
      (field count (type integer)))))`);

assert.equal(result.__tag, "Ok");
if (result.__tag === "Ok") {
  assert.equal(result.content.module.name, "shop");
  assert.equal(
    result.content.canonical,
    [
      "(plgg-ir 1",
      "  (module shop",
      "    (entity order",
      "      (field count",
      "        (type integer))",
      "      (field total",
      "        (type",
      "          (money JPY))))))",
    ].join("\n"),
  );
}
```

### 型の不整合を診断データとして受け取る

フィールドの型は単なる物理型ではなくドメイン上の意味を保持します。たとえば `(money JPY)` と `(money USD)` は互いに異なる型として区別され、数値用の比較演算子 `>=` にそのまま渡すこともできません。診断メッセージには期待された型と実際の型が明示されます。

```ts
import assert from "node:assert/strict";
import { compileManifest } from "plgg-ir-manifest";

const result = compileManifest(`
(plgg-ir 1
  (module shop
    (entity order
      (field total (type (money JPY)))
      (field fee (type (money USD)))
      (invariant (>= total fee)))))`);

assert.equal(result.__tag, "Err");
if (result.__tag === "Err") {
  assert.deepEqual(
    result.content.map((d) => d.message),
    [
      "operand 1: expected decimal but found (money JPY)",
      "operand 2: expected decimal but found (money USD)",
    ],
  );
}
```

### 派生フィールドの再計算順序を求める

`derive` で定義した派生フィールドは依存グラフを形成します（循環依存はコンパイルエラーになります）。`updatePlanFor` は、指定したフィールドが更新されたときに再計算が必要な派生フィールドを、依存順に並べた配列で返します。

```ts
import assert from "node:assert/strict";
import { compileManifest, updatePlanFor } from "plgg-ir-manifest";

const result = compileManifest(`
(plgg-ir 1
  (module shop
    (entity order
      (field tax-rate (type percentage))
      (field total (type (money JPY))
        (derive (sum (children items subtotal))))
      (field tax (type (money JPY))
        (derive (* total tax-rate)))
      (relation items
        (target order-item)
        (cardinality many)
        (inverse order)))
    (entity order-item
      (field subtotal (type (money JPY)))
      (relation order
        (target order)
        (cardinality one)
        (inverse items)))
    (aggregate order-aggregate
      (root order)
      (members order-item)
      (consistency immediate))))`);

assert.equal(result.__tag, "Ok");
if (result.__tag === "Ok") {
  assert.deepEqual(
    updatePlanFor(result.content.module, {
      entity: "order-item",
      field: "subtotal",
    }),
    [
      { entity: "order", field: "total" },
      { entity: "order", field: "tax" },
    ],
  );
}
```

## 静的検査の対象

- バージョン番号：ルートフォームが `(plgg-ir 1 ...)` であることを検査します。
- 閉じた語彙：未定義のフォームやバリデーション規則は暗黙に無視せず、すべてコンパイルエラーにします。
- 名前の重複：エンティティ・フィールド・リレーションの重複宣言を、最初の宣言位置とあわせて報告します。
- 意味型：`customer-id` と `organization-id`、`(money JPY)` と `(money USD)` などを厳密に区別します。使用できる演算子は `and or not = >= <= > < before + *` のみに限定されています。
- リレーションと集約：参照先エンティティの存在、双方向 `inverse` の整合性、集約ルートとメンバーの所属関係を検査します。
- ビューとアクション：ビューの参照パスが読み込み範囲や集約境界を越えていないか、また状態変更（`effect`）を伴うアクションに認可指定 `(authorize ...)` と対応するポリシーが存在するかを検査します。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `compileManifest(source)` | マニフェストを静的検査し、`{ module, canonical }` を返す |
| `manifestLanguage` | マニフェスト単体の `Language`（`compileSource` に渡せる定義） |
| `manifestDialect` | 合成用の `Dialect`（`compose` と `mapDialect` で他方言と結合） |
| `derivedUpdateOrder(module)` | モジュール内の全派生フィールドのトポロジカル順序を算出 |
| `updatePlanFor(module, ref)` | 特定フィールドの変更時に再計算すべき派生フィールド列を算出 |
| `Module` / `Entity` / `Field` / `Relation` / `Aggregate` | 解決済みドメインモデルの型 |
| `View` / `Action` / `Policy` / `Projection` | Web システム語彙の解決済みモデル型 |
| `entityOf` / `viewOf` / `policyOf` / `projectionOf` | `Module` から名前で各定義を検索する関数 |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

## 関連

- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plggmatic](/packages/plggmatic/)
