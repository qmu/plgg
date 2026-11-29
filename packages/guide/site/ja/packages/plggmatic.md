# plggmatic

列を横に並べる画面のための UI フレームワークです。配色、レイアウト、ボタンやカードなどの部品を、`plgg-view` の `Html` を返す関数として提供します。管理画面やドキュメントサイトのように、一覧から詳細へと列が右に開いていく画面に向いています。

```plgg-flow
node Props at -180 -150 label "props (Option)"
node Part at -180 -60 label "部品 card/button"
node Pane at 50 -60 label "mainPane/navPane"
node Col at 50 30 label "column"
node Row at 260 30 label "row"
node Html at 260 120 label "Html<Msg>"
node Cls at 260 -60 label "pm-* クラス"
node Css at 260 -150 label "配色・CSS"
Props -> Part
Part -> Pane
Pane -> Col step
Col -> Row "横に並ぶ"
Row -> Html
Row -> Cls
Cls -> Css
```

部品は領域に、領域は列に、列は `row` に入れ子になり、全体が一つの `Html<Msg>` になります。見た目は要素に付く `pm-*` のクラスと、それに当たる CSS が決めます。

## インストール

```sh
npm install plgg plgg-view plggmatic
```

## 使い方

### 部品を組み合わせる

部品は `(props) => Html<Msg>` という関数です。props は省略できる項目を持たず、無いかもしれない値は `Option` で渡します。

### `plggmatic-order.ts`

```ts
import { none, some } from "plgg";
import { type Html } from "plgg-view";
import { badge, button, card } from "plggmatic";

export type OrderMsg = "open" | "cancel";

export const orderCard = (
  id: string,
  paid: boolean,
): Html<OrderMsg> =>
  card<OrderMsg>({
    title: some(`注文 ${id}`),
    body: [
      badge({
        label: paid ? "支払い済み" : "未払い",
        tone: none(),
      }),
    ],
    foot: [
      button({
        label: "開く",
        onPress: "open",
        disabled: false,
      }),
    ],
  });
```

カードは見出し、本文、操作の欄からなります。`foot` が空なら操作の欄は描きません。`button` は `disabled` が `true` のとき、クリックのハンドラーを付けません。

### レイアウト

`row` は列を横に並べ、`column` は一つの列です。`mainPane`・`navPane`・`asidePane` は列の中の領域で、それぞれ `main`・`nav`・`aside` の要素になります。どれも `(parts, children)` を受け取ります。`parts` はスタイルの部品で、設定のオブジェクトはありません。

```ts
import assert from "node:assert/strict";
import { renderToString } from "plgg-view";
import { column, mainPane, row } from "plggmatic";
import { orderCard } from "./plggmatic-order.ts";

const screen = row([], [
  column([], [
    mainPane([], [
      orderCard("A-001", true),
      orderCard("A-002", false),
    ]),
  ]),
]);

const html = renderToString(screen);
assert.match(html, /<main class="pm-pane">/);
assert.match(html, /注文 A-001/);
assert.match(html, /未払い/);
```

描かれた要素には `pm-row`・`pm-col` などのクラスが付きます。これらの名前は `rowClass`・`colClass` などとして公開されているので、文字列を直接書かずに参照できます。

## 配色とスタイル

配色は明るい配色と暗い配色を持ち、色は `var(--pm-*)` の CSS 変数で参照します。ルートに `dark` クラスを付けると、画面全体が暗い配色に切り替わります。

スタイルシートは `kitCss(theme)` が返します。これは構造を決める `kitSystemCss` と、色・書体・余白を決める `kitAppearanceCss` を順につなげたものです。見た目は `Appearance` という値で、既定は `monochrome` です。`{ ...monochrome, radius: "6px" }` のように一部を変えた見た目を作れます。

色や余白の小さな単位（`p`・`text` など）は `plggmatic/style` から読み込みます。要素の作成関数と名前がぶつからないよう、入口を分けてあります。

## 宣言から画面を作る

`declare` でメニュー、データの一覧と詳細、操作、検索を値として書き、`schedule` に渡すと、`plgg-view` のプログラムに必要な `Model`・`Msg`・`update`・URL の読み書きが作られます。画面の描き方は宣言に含めないので、同じ宣言を列の並びとしても、一画面ずつの表示としても描けます。

## 主な API

| 名前 | 内容 |
| --- | --- |
| `row`・`column`・`pane` | 列の並び、一つの列、列の中の領域 |
| `mainPane`・`navPane`・`asidePane` | `main`・`nav`・`aside` の領域 |
| `button`・`iconButton`・`menuButton` | ボタン |
| `card`・`badge`・`tag`・`divider`・`emptyState` | 表示の部品 |
| `alert`・`toast`・`progress`・`confirmDialog` | 通知と確認 |
| `textInput`・`numberInput`・`dateInput`・`checkbox`・`radioGroup`・`selectInput` | 入力の部品 |
| `dataTable`・`descList`・`propertyList`・`pagination` | 一覧と詳細 |
| `shell`・`sidebarNav`・`breadcrumb`・`languageMenu` | 画面の枠と移動 |
| `kitCss`・`kitSystemCss`・`kitAppearanceCss` | スタイルシートを作る |
| `monochrome`・`soft` | 既定の見た目 |
| `declare`・`schedule` | 宣言から画面のプログラムを作る |
| `menu`・`menuEntry`・`collection`・`query` | 宣言の語彙 |
| `resolveTrail`・`encodeTrail`・`decodeTrail` | 開いている列の並びと URL |

列の並びの計算だけを使いたいときは、`plggmatic/columns` から読み込みます。こちらは `plgg` だけに依存し、ずっと小さく済みます。

## 制限

実験的なパッケージです。API は変わることがあります。

部品の一覧と実際の表示は [plggmatic のリファレンス](https://plggmatic.qmu.co.jp/) にあります。

## 関連

- [plgg-view](/packages/plgg-view/)
- [plggpress](/packages/plggpress/)
