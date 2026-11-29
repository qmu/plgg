# plgg-ir-manifest

Domain Manifest の方言です。LLM エージェントが書いた型付きの Lisp 風マニフェスト（エンティティ、フィールド、関連、集約、ビュー、アクション、派生値）を静的に検査し、決定的な正規形の IR を返します。`plggmatic` などの利用側は、この正規形を解釈します。

[plgg-ir-syntax](/packages/plgg-ir-syntax/) で読み込み、[plgg-ir-language](/packages/plgg-ir-language/) の枠組みで型とスコープを検査します。このパッケージが加えるのはドメインの語彙と検証規則です。同じ枠組みの上に、論証を扱う [plgg-ir-thesis](/packages/plgg-ir-thesis/) と図を扱う [plgg-ir-diagram](/packages/plgg-ir-diagram/) があります。

```text
plgg-ir-syntax ── plgg-ir-language ── plgg-ir-manifest
```

> 実験的なパッケージです。API は変わる可能性があります。

```plgg-flow
node Src at -180 -130 label "マニフェスト"
node Parse at 40 -130 label "plgg-ir-syntax"
node Check at -180 -30 label "語彙と検査規則"
node Diag at -200 70 label "診断"
node Module at 60 -30 label "module（解決済み）"
node Canon at 60 70 label "canonical（整列済み）"
node Use at 230 170 label "plggmatic など"
Src -> Parse
Parse -> Check step
Check -> Diag "Err"
Check -> Module "Ok"
Check -> Canon "Ok"
Module -> Use
Canon -> Use
```

`compileManifest` の一回の呼び出しで起きることです。成功すると右の二つが一緒に返り、失敗すると下の診断だけが返ります。

## インストール

```sh
npm install plgg plgg-ir-syntax plgg-ir-language plgg-ir-manifest
```

## 使い方

### マニフェストをコンパイルする

ルートは `(plgg-ir 1 (module ...))` です。`compileManifest` は `Result<{ module, canonical }, ReadonlyArray<SemDiagnostic>>` を返します。`module` は解決済みのモデル、`canonical` は正規形のテキストです。正規形ではエンティティやフィールドが並べ替えられるので、同じ意味のソースは同じテキストになります。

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

### 型の誤りを診断で受け取る

フィールドの型は保存形式ではなく意味を保ちます。`(money JPY)` と `(money USD)` は別の型で、比較演算子 `>=` にも渡せません。診断には期待した型と実際の型が入ります。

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

### 派生値の更新順を求める

`derive` で宣言したフィールドは依存グラフになります。循環はコンパイルエラーです。`updatePlanFor` は、あるフィールドが変わったときに再計算する派生フィールドを、依存する側が後になる順で返します。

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

## 静的に検査される内容

- バージョン：ルートは `(plgg-ir 1 ...)` でなければなりません。
- 語彙：未知の句や検証規則はコンパイルエラーになります。無視はしません。
- 名前：エンティティ、フィールド、関連の重複を、最初の宣言位置とともに報告します。
- 型：`customer-id` と `organization-id`、`(money JPY)` と `(money USD)` を区別します。演算子は `and or not = >= <= > < before + *` の閉じた集合です。
- 関連と集約：対象の存在、`inverse` の対応、集約のメンバーとルートの関係を検査します。
- ビューとアクション：レイアウトのパスが読み込み済みの範囲や集約の境界を越えないか、`(authorize ...)` のない効果付きアクションがないかを検査します。ポリシーがなければ拒否します。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `compileManifest(source)` | マニフェストを検査し、`{ module, canonical }` を返します。 |
| `manifestLanguage` | マニフェストの `Language`。`compileSource` に渡せます。 |
| `manifestDialect` | 合成用の方言。`compose` と `mapDialect` で利用側の方言と組み合わせます。 |
| `derivedUpdateOrder(module)` | 派生フィールド全体のトポロジカル順。 |
| `updatePlanFor(module, ref)` | 変更が引き起こす再計算の順序。 |
| `Module` / `Entity` / `Field` / `Relation` / `Aggregate` | 解決済みモデルの型。 |
| `View` / `Action` / `Policy` / `Projection` | Web システム語彙のモデル型。 |
| `entityOf` / `viewOf` / `policyOf` / `projectionOf` | モジュールから名前で取り出します。 |

## 関連

- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plggmatic](/packages/plggmatic/)
