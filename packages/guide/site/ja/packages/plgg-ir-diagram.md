# plgg-ir-diagram

図をテキストで書き、参照とポートの型を検査するパッケージです。ノード、グループ、ポート、エッジを宣言すると、検査済みの図のデータと正規形の IR が返ります。plggpress の Markdown では `plgg-diagram` フェンスが操作できる図になります。

`plgg-ir` ファミリーの 3 つ目の方言です。読みやすい表層構文を S 式に変換し、[plgg-ir-syntax](/packages/plgg-ir-syntax/) の構文木として扱います。参照の解決と型の照合は [plgg-ir-language](/packages/plgg-ir-language/) の `Dialect`（`diagramDialect`）で行います。[plgg-ir-manifest](/packages/plgg-ir-manifest/) や [plgg-ir-thesis](/packages/plgg-ir-thesis/) と同じ枠組みを使い、互いには依存しません。

```text
plgg-ir-syntax ── plgg-ir-language ── plgg-ir-diagram
```

```plgg-flow
node Fence at -140 -186 label "plgg-diagram フェンス"
node Surface at -140 -114 label "表層構文"
node Sexp at -140 -24 label "S 式"
node Check at -140 54 label "diagramDialect"
node Ir at -140 132 label "正準 IR"
node Diag at 124 -24 label "診断（参照・型の誤り）"
node Dia at 124 54 label "Diagram（nodes, edges）"
node View at 124 132 label "対話できる図"
Fence -> Surface
Surface -> Sexp "変換"
Sexp -> Check
Check -> Diag
Check -> Dia
Check -> Ir
Dia -> View
Ir -> Sexp "読み戻し"
```

左の列を上から読みます。表層構文は S 式に変換されてから検査され、結果は右の列に出ます。下の正準 IR は同じ入口に戻せるので、どちらの形でも同じ図になります。

## インストール

```sh
npm install plgg plgg-ir-syntax plgg-ir-language plgg-ir-diagram
```

## 図の書き方

```text
diagram orders {
  group shop "店舗" {
    node cart "カート" { out submit: Order }
  }
  node api "受注 API" { in receive: Order }
  edge checkout: cart.submit -> api.receive "注文を送る"
}
```

- `node` と `group` は図全体で一意の ID を持ちます。表示名を省くと ID を表示します。グループは入れ子にできます。
- `cart -> api` はノード間の接続です。`cart.submit -> api.receive` は出力ポートと入力ポートの接続で、両端の型名を照合します。宣言より前の参照も使えます。
- `edge checkout:` を省くと、両端から接続 ID を作ります。同じ両端に複数の線を引くときは、それぞれに ID を付けます。

## 使い方

### 図をコンパイルする

`compileDiagram(source)` は成功時に図の ID、ノード、エッジ、正規形の IR を返します。正規形の IR も同じ関数で読み込めます。

```ts
import assert from "node:assert/strict";
import { compileDiagram } from "plgg-ir-diagram";

const result = compileDiagram(`diagram orders {
  node cart "カート" { out submit: Order }
  node api "受注 API" { in receive: Order }
  edge checkout: cart.submit -> api.receive "注文を送る"
}`);

assert.equal(result.__tag, "Ok");
if (result.__tag === "Ok") {
  const diagram = result.content;
  assert.equal(diagram.id, "orders");
  assert.deepEqual(diagram.edges, [
    {
      id: "checkout",
      source: "cart",
      target: "api",
      sourceHandle: "submit",
      targetHandle: "receive",
      label: "注文を送る",
    },
  ]);
  // 正規形の IR を読み直しても同じ図になる
  const again = compileDiagram(diagram.ir);
  assert.equal(again.__tag, "Ok");
  if (again.__tag === "Ok")
    assert.deepEqual(again.content, diagram);
}
```

### 型の合わない接続を拒否する

失敗時は診断の配列が返ります。各診断の `range` が原文の該当箇所を指します。

```ts
import assert from "node:assert/strict";
import { compileDiagram } from "plgg-ir-diagram";

const result = compileDiagram(`diagram d {
  node a "A" { out x: Order }
  node b "B" { in y: Invoice }
  a.x -> b.y
}`);

assert.equal(result.__tag, "Err");
if (result.__tag === "Err") {
  const [first] = result.content;
  assert.equal(first?.code, "diagram.payload");
  assert.equal(
    first?.message,
    "Order を Invoice に接続できません",
  );
  assert.equal(first?.range.start.line, 4);
}
```

## plggpress で使う

plggpress のページに `plgg-diagram` フェンスを書くと、ビルド時に検査され、操作できる図になります。「平面」「立体」で視点を切り替えられます。「図のソース」で編集すると、最後に検査を通った図を表示し、診断を押すとエラー箇所を選択します。変更を公開するには Markdown を編集して再ビルドします。

ブラウザー用の部品は `plgg-ir-diagram/widget`、`plgg-ir-diagram/editor`、`plgg-ir-diagram/flow` などのサブパスから読み込みます。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `compileDiagram(source)` | 表層構文または正規形の IR を検査し、図のデータを返します。 |
| `Diagram` | 成功時の結果の型（`id`、`ir`、`nodes`、`edges`）。 |
| `diagramDialect` | 図の語彙を定義した `Dialect`。 |

## 関連

- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
