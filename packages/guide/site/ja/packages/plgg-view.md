# plgg-view

ブラウザーの画面を Elm Architecture で書くためのライブラリーです。画面は型付きの `Html<Msg>` という値で、状態の変化はすべて `update` に届くメッセージとして扱います。同じ `Html` をサーバー側で文字列に描くこともできます。

```plgg-flow
node Init at -220 -200 label "init"
node Model at -220 -110 label "Model"
node View at 200 -110 label "view"
node Html at 200 0 label "Html<Msg>"
node Dom at -30 0 label "DOM (差分だけ)"
node Str at 200 100 label "renderToString"
node Upd at -220 0 label "update"
node Cmd at -220 100 label "Cmd<Msg>"
Init -> Model
Model -> View
View -> Html
Html -> Dom "sandbox"
Html -> Str "サーバー"
Dom -> Upd "Msg"
Upd -> Model "次の状態"
Upd -> Cmd
Cmd -> Upd "Msg"
```

状態は `Model` から `view` を通って `Html` になり、画面のイベントと `Cmd` の結果は `Msg` として `update` に戻ります。同じ `Html` はブラウザーでは DOM に、サーバーでは文字列になります。

## インストール

```sh
npm install plgg plgg-view
```

## 使い方

画面は三つの純粋な関数で書きます。`init` が最初の状態、`update` がメッセージを受けて次の状態を返す関数、`view` が状態から画面を作る関数です。状態を書き換えるコードも、DOM を操作するコードも書きません。

### `plgg-view-counter.ts`

```ts
import { el, onClick, text, type Html } from "plgg-view";
import { cmdNone, type Cmd, type Sandbox } from "plgg-view/client";

type Model = Readonly<{ count: number }>;
type Msg = "inc" | "dec";

const update = (
  msg: Msg,
  m: Model,
): readonly [Model, Cmd<Msg>] => [
  { count: msg === "inc" ? m.count + 1 : m.count - 1 },
  cmdNone(),
];

const view = (m: Model): Html<Msg> =>
  el(
    "div",
    [],
    [
      el("h1", [], [text(`count: ${m.count}`)]),
      el("button", [onClick<Msg>("dec")], [text("-")]),
      el("button", [onClick<Msg>("inc")], [text("+")]),
    ],
  );

export const counter: Sandbox<Model, Msg> = {
  init: [{ count: 0 }, cmdNone()],
  update,
  view,
};
```

ボタンが押されると、`onClick` に渡したメッセージが `update` に届きます。ランタイムは新しい `view` を前回の画面と比べ、変わった部分だけを DOM に反映します。入力欄のフォーカスやカーソル位置は保たれます。

ブラウザーでは `plgg-view/client` の `sandbox` に渡して表示します。

```text
sandbox(counter)(document.getElementById("app"))
```

### 描画を確かめる

`update` と `view` は純粋な関数なので、ブラウザーが無くても確かめられます。`renderToString` は `Html` を HTML の文字列にします。文字列と属性値はエスケープされ、イベントハンドラーは捨てられます。

```ts
import assert from "node:assert/strict";
import { renderToString } from "plgg-view";
import { counter } from "./plgg-view-counter.ts";

const [start] = counter.init;
const [next] = counter.update("inc", start);
assert.equal(next.count, 1);
assert.match(
  renderToString(counter.view(next)),
  /<h1>count: 1<\/h1>/,
);
```

### 子の画面を組み込む

`mapHtml` は、子の画面が出すメッセージを親のメッセージに包み直します。子を独立した部品として書き、親の `update` で受け取れます。

```ts
import assert from "node:assert/strict";
import { el, mapHtml, onClick, renderToString, text, type Html
} from "plgg-view";

type ChildMsg = "toggle";
type ParentMsg = Readonly<{
  from: "left" | "right";
  msg: ChildMsg;
}>;

const child = (label: string): Html<ChildMsg> =>
  el(
    "button",
    [onClick<ChildMsg>("toggle")],
    [text(label)],
  );

const parent: Html<ParentMsg> = el(
  "div",
  [],
  [
    mapHtml((msg: ChildMsg): ParentMsg => ({
      from: "left",
      msg,
    }))(child("左")),
    mapHtml((msg: ChildMsg): ParentMsg => ({
      from: "right",
      msg,
    }))(child("右")),
  ],
);

assert.equal(
  renderToString(parent),
  "<div><button>左</button><button>右</button></div>",
);
```

## 副作用

`update` は副作用を実行しません。HTTP の呼び出しやタイマーは、`Cmd` と `Sub` というデータとして返します。実行するのはランタイムです。

| 名前 | 内容 |
| --- | --- |
| `cmdNone()` | 何もしない |
| `cmdEffect(() => Promise<Msg>)` | 非同期の処理を実行し、結果のメッセージを `update` に届ける |
| `cmdBatch` | 複数の `Cmd` をまとめる |
| `interval(key, ms, toMsg)` | 一定の間隔でメッセージを送る購読 |
| `windowEvent(key, name, toMsg)` | `window` のイベントを購読する |
| `custom(key, start)` | WebSocket などを自分でつなぐ購読 |

購読は `key` で区別されます。`subscriptions(model)` の結果が変わると、ランタイムは新しい key の購読を始め、消えた key の購読を止めます。

## 主な API

`plgg-view` は DOM に依存しないので、サーバーでも使えます。ブラウザーに触れるコードは `plgg-view/client` にまとめてあります。

| 名前 | 入口 | 内容 |
| --- | --- | --- |
| `Html<Msg>` | `plgg-view` | 画面の木。要素とテキストの和 |
| `el(tag, attrs, children)` | `plgg-view` | 任意の要素を作る |
| `div`・`button`・`input` など | `plgg-view` | 要素ごとの作成関数 |
| `text` | `plgg-view` | テキストの葉 |
| `attr`・`class_`・`href` など | `plgg-view` | 属性 |
| `onClick`・`onInput`・`onChange`・`onSubmit` | `plgg-view` | イベントからメッセージを作る |
| `key` | `plgg-view` | リストの要素に付けるキー。並べ替えても要素が保たれる |
| `lazy(fn, arg)` | `plgg-view` | `arg` が前回と同じなら部分木を作り直さない |
| `mapHtml` | `plgg-view` | 画面のメッセージの型を変える |
| `transition`・`fadeIn`・`slideIn` | `plgg-view` | 要素の出入りのアニメーション |
| `renderToString` | `plgg-view` | `Html` を HTML の文字列にする |
| `sandbox` | `plgg-view/client` | URL を扱わない画面を起動する |
| `application` | `plgg-view/client` | URL を状態に含める画面を起動する |
| `cmdNone`・`cmdEffect`・`cmdBatch` | `plgg-view/client` | 副作用のデータ |
| `subNone`・`subBatch`・`interval`・`windowEvent`・`custom` | `plgg-view/client` | 購読のデータ |

## URL と状態

`application` は URL を状態に含めます。`init` と `onUrlChange` で URL から状態を作り、`toUrl` で状態から URL を作ります。同じ origin のリンクのクリックはランタイムが受け取り、メッセージとして `update` に届けます。戻るボタンで前の状態に戻れ、URL を共有すれば同じ画面を開けます。クエリ文字列は `plgg-router` の `parseQuery`・`serializeQuery` で扱います。

## 制限

- 実験的なパッケージです。API は変わることがあります。
- JSX は使えません。要素は関数で作ります。
- ハイドレーションはありません。ブラウザーでの起動時は `init` から描き直します。
- `lazy` を使ったリストは、キーで並べ替えを追跡できません。

## 関連

- [plgg](/packages/plgg/)
- [plggmatic](/packages/plggmatic/)
- [plgg-flow](/packages/plgg-flow/)
