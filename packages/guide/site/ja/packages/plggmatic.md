# plggmatic

列を横に並べるマルチカラム（複数列）画面向けの UI フレームワークです。テーマ、レイアウト、ボタンやカードなどの UI コンポーネントを、`plgg-view` の `Html` を返す関数として提供します。管理画面やドキュメントサイトのように、一覧から詳細へと列が右へ開いていく UI に適しています。

```plgg-flow
node Props at -180 -150 label "props (Option)"
node Part at -180 -60 label "コンポーネント card / button"
node Pane at 50 -60 label "mainPane / navPane"
node Col at 50 30 label "column"
node Row at 260 30 label "row"
node Html at 260 120 label "Html<Msg>"
node Cls at 260 -60 label "pm-* クラス"
node Css at 260 -150 label "テーマ・CSS"
Props -> Part
Part -> Pane
Pane -> Col step
Col -> Row "横に並ぶ"
Row -> Html
Row -> Cls
Cls -> Css
```

コンポーネントはペイン（領域）に、ペインは `column`（列）に、列は `row` に入れ子になり、全体が 1 つの `Html<Msg>` になります。外観は各要素に付与される `pm-*` クラスと、`kitCss` が生成するスタイルシートで決まります。

## インストール

```sh
npm install plgg plgg-view plggmatic
```

## 使い方

### コンポーネントを組み合わせる

各コンポーネントは `(props) => Html<Msg>` の関数です。`props` にはオプショナルプロパティ（`?:`）を使わず、省略しうる項目はすべて `Option` で渡します。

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

`card` は見出し、本文、フッター操作欄で構成されます。`foot` が空配列ならフッターは描画されません。`button` は `disabled` が `true` のときクリックイベントのハンドラーを付与しません。

### レイアウト

`row` は複数の列を横に並べ、`column` は 1 つの列を表します。`mainPane`・`navPane`・`asidePane` は列内の領域で、それぞれ `main`・`nav`・`aside` 要素を描画します。いずれも `(parts, children)` を受け取り、`parts` にはスタイル指定の配列を渡します。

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

出力される要素には `pm-row`・`pm-col` などのクラスが付きます。クラス名は `rowClass`・`colClass` などの定数としても公開されているため、文字列リテラルを直接書かずに参照できます。

## テーマとスタイル

テーマ切り替え（ライトモード・ダークモード）に対応しており、色は `var(--pm-*)` の CSS 変数で参照します。ルート要素に `dark` クラスを付けると、画面全体がダークモードに切り替わります。

スタイルシート文字列は `kitCss(theme)` で生成します。これはレイアウト構造を定義する `kitSystemCss` と、色・書体・角丸・余白を定義する `kitAppearanceCss` を連結したものです。外観の設定は `Appearance` 型の値で表し、既定値は `monochrome` です。`{ ...monochrome, radius: "6px" }` のように一部のトークンを上書きしてカスタマイズできます。

余白や文字色などの細かなスタイル関数（`p`・`text` など）は、HTML 要素の生成関数と名前が衝突しないようサブパス `plggmatic/style` からインポートします。

## 宣言から画面を構築する

`declare` でメニュー、コレクションの一覧と詳細、アクション、検索条件をデータとして定義し、`schedule` に渡すと、`plgg-view` アプリケーションに必要な `Model`・`Msg`・`update` および URL のエンコード・デコードが一括で生成されます。描画方法は宣言から分離されているため、同じ宣言をマルチカラム表示にも単一画面表示にも使えます。

## 主な API

| 名前 | 内容 |
| --- | --- |
| `row`・`column`・`pane` | 列の並び、単一の列、列内の領域 |
| `mainPane`・`navPane`・`asidePane` | `main`・`nav`・`aside` 要素に対応する領域 |
| `button`・`iconButton`・`menuButton` | ボタン系コンポーネント |
| `card`・`badge`・`tag`・`divider`・`emptyState` | 表示コンポーネント |
| `alert`・`toast`・`progress`・`confirmDialog` | 通知・進捗・確認ダイアログ |
| `textInput`・`numberInput`・`dateInput`・`checkbox`・`radioGroup`・`selectInput` | フォーム入力コンポーネント |
| `dataTable`・`descList`・`propertyList`・`pagination` | テーブル・定義リスト・ページネーション |
| `shell`・`sidebarNav`・`breadcrumb`・`languageMenu` | アプリケーション外枠・サイドバー・ナビゲーション |
| `kitCss`・`kitSystemCss`・`kitAppearanceCss` | スタイルシート文字列の生成 |
| `monochrome`・`soft` | 組み込みの `Appearance` プリセット |
| `declare`・`schedule` | 宣言データからの状態遷移プログラム構築 |
| `menu`・`menuEntry`・`collection`・`query` | 画面構造を記述する宣言関数 |
| `resolveTrail`・`encodeTrail`・`decodeTrail` | 開いている列の並び（トレイル）と URL の相互変換 |

開いている列の並びの計算だけを利用したい場合は、サブパス `plggmatic/columns` から読み込めます。こちらは `plgg` のみに依存する軽量なモジュールです。

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

全コンポーネントの一覧とライブプレビューは [plggmatic のドキュメント](https://plggmatic.qmu.co.jp/)を参照してください。

## 関連

- [plgg-view](/packages/plgg-view/)
- [plggpress](/packages/plggpress/)
