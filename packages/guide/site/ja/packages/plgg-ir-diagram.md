# plgg-ir-diagram

図をテキストで記述し、ノード参照とポートの型整合性を静的検査するパッケージです。ノード、グループ、入出力ポート、エッジを宣言すると、検査済みの図データと正規形 IR が返ります。`plggpress` の Markdown 内では `plgg-diagram` コードフェンスがそのまま対話操作できる図として描画されます。

`plgg-ir` ファミリーの 3 つ目の方言にあたります。読み書きしやすい表層構文を S 式に変換して [plgg-ir-syntax](/packages/plgg-ir-syntax/) の構文木として扱い、参照解決とポートの型照合は [plgg-ir-language](/packages/plgg-ir-language/) の `Dialect`（`diagramDialect`）で実行します。[plgg-ir-manifest](/packages/plgg-ir-manifest/) や [plgg-ir-thesis](/packages/plgg-ir-thesis/) と同じ基盤の上に構築されており、方言どうしの依存はありません。

```text
plgg-ir-syntax ── plgg-ir-language ── plgg-ir-diagram
```

```plgg-flow
node Fence at -140 -186 label "plgg-diagram フェンス"
node Surface at -140 -114 label "表層構文"
node Sexp at -140 -24 label "S 式"
node Check at -140 54 label "diagramDialect"
node Ir at -140 132 label "正規形 IR"
node Diag at 124 -24 label "診断（参照・型の不整合）"
node Dia at 124 54 label "Diagram（nodes, edges）"
node View at 124 132 label "対話操作できる図"
Fence -> Surface
Surface -> Sexp "変換"
Sexp -> Check
Check -> Diag
Check -> Dia
Check -> Ir
Dia -> View
Ir -> Sexp "再読み込み"
```

表層構文は S 式へ変換されてから `diagramDialect` で検査され、検査済みの `Diagram` データ・正規形 IR・診断結果が得られます。出力された正規形 IR もそのまま `compileDiagram` に渡せるため、表層構文と正規形 IR のどちらからでも同じ図が再現されます。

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

- `node` と `group` は図全体で一意の ID を持ちます。ラベル文字列を省略すると ID がそのまま表示され、グループは入れ子にできます。
- `cart -> api` はノード間の接続です。`cart.submit -> api.receive` は出力ポートと入力ポートの接続を表し、両端のポート型名が一致するか検査されます。宣言より前のノードやポートも参照できます。
- `edge checkout:` を省略すると両端の名前からエッジ ID が自動生成されます。同じ両端の間に複数のエッジを引く場合は、それぞれに明示的なエッジ ID を付けます。

## 使い方

### 図をコンパイルする

`compileDiagram(source)` は成功時に図の ID、ノード一覧、エッジ一覧、正規形 IR を返します。正規形 IR を再度 `compileDiagram` に渡しても同じ結果になります。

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
  // 正規形 IR を読み直しても同じ図になる
  const again = compileDiagram(diagram.ir);
  assert.equal(again.__tag, "Ok");
  if (again.__tag === "Ok")
    assert.deepEqual(again.content, diagram);
}
```

### ポートの型が一致しない接続を検出する

検査に失敗すると診断の配列が `Err` で返り、各診断の `range` がソース上の該当箇所を指し示します。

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

`plggpress` の Markdown ページに `plgg-diagram` フェンスを書くと、ビルド時に静的検査が行われ、ページ上で操作できる図として埋め込まれます。「平面」「立体」ボタンで視点を切り替えられるほか、「図のソース」パネルでテキストを編集してその場で再検証できます（診断をクリックすると該当範囲が選択されます）。変更をサイトに反映するには Markdown 原稿を更新して再ビルドします。

ブラウザー向け UI コンポーネントは `plgg-ir-diagram/widget`・`plgg-ir-diagram/editor`・`plgg-ir-diagram/flow` などのサブパスからインポートします。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `compileDiagram(source)` | 表層構文または正規形 IR を検査し、`Diagram` を返す |
| `Diagram` | コンパイル成功時の図データ型（`id`・`ir`・`nodes`・`edges`） |
| `diagramDialect` | 図の語彙と検査規則を定義した `Dialect` |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

## 関連

- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
