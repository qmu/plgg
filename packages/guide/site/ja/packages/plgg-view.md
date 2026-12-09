# plgg-view

ブラウザー UI を Elm Architecture で記述するためのライブラリです。画面は型付きの `Html<Msg>` という値で表し、状態の変化はすべて `update` に届くメッセージとして扱います。同じ `Html` をサーバーサイドで HTML 文字列に描画することもできます。

```plgg-flow
node Init at -220 -200 label "init"
node Model at -220 -110 label "Model"
node View at 200 -110 label "view"
node Html at 200 0 label "Html<Msg>"
node Dom at -30 0 label "DOM（差分更新）"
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

状態 `Model` から `view` を通して `Html<Msg>` を作り、画面のイベントや副作用 `Cmd` の結果はメッセージ `Msg` として `update` に戻ります。同じ `Html` はブラウザーでは差分更新で DOM に反映され、サーバーでは `renderToString` で文字列になります。

## インストール

```sh
npm install plgg plgg-view
```

## 使い方

アプリケーションは 3 つの純粋な要素で構成します。`init` が初期状態、`update` がメッセージを受け取って次の状態を返す関数、`view` が状態から画面を構築する関数です。状態を直接書き換えるコードや DOM を直接操作するコードは書きません。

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

ボタンがクリックされると、`onClick` に指定したメッセージが `update` に届きます。ランタイムは新しい `view` の結果を前回のツリーと比較し、変化した箇所だけを DOM に反映します。入力欄のフォーカスやカーソル位置はそのまま維持されます。

ブラウザーでは `plgg-view/client` の `sandbox` に渡してマウントします。

```text
sandbox(counter)(document.getElementById("app"))
```

### 描画結果を検証する

`update` と `view` は純粋関数であるため、ブラウザー環境がなくてもテストできます。`renderToString` は `Html` を HTML 文字列に変換します。テキストと属性値は自動でエスケープされ、イベントハンドラーは出力から除かれます。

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

### 子コンポーネントを組み込む

`mapHtml` は、子ビューが発行するメッセージを親のメッセージ型に変換します。子ビューを独立したコンポーネントとして定義し、親の `update` に統合できます。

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

## 副作用と購読

`update` の中では副作用を直接実行しません。HTTP リクエストやタイマーは `Cmd` と `Sub` というデータとして返し、ランタイムが実行します。

| 名前 | 内容 |
| --- | --- |
| `cmdNone()` | 副作用なし |
| `cmdEffect(() => Promise<Msg>)` | 非同期処理を実行し、結果のメッセージを `update` に送る `Cmd` |
| `cmdBatch` | 複数の `Cmd` をまとめる `Cmd` |
| `interval(key, ms, toMsg)` | 一定間隔でメッセージを発行する購読 |
| `windowEvent(key, name, toMsg)` | `window` イベントの購読 |
| `custom(key, start)` | WebSocket などを接続するカスタム購読 |

購読は `key` で識別されます。`subscriptions(model)` の戻り値が変わると、ランタイムは新しく現れた `key` の購読を開始し、なくなった `key` の購読を解除します。

## 主な API

`plgg-view` は DOM に依存しないためサーバーでも利用できます。ブラウザー専用のランタイムはサブパス `plgg-view/client` に分離されています。

| 名前 | サブパス | 内容 |
| --- | --- | --- |
| `Html<Msg>` | `plgg-view` | 仮想 DOM ツリー（要素ノードとテキストノードのユニオン型） |
| `el(tag, attrs, children)` | `plgg-view` | 任意の HTML 要素を生成 |
| `div`・`button`・`input` など | `plgg-view` | タグごとの要素生成関数 |
| `text` | `plgg-view` | テキストノードを生成 |
| `attr`・`class_`・`href` など | `plgg-view` | 属性の生成 |
| `onClick`・`onInput`・`onChange`・`onSubmit` | `plgg-view` | DOM イベントからメッセージを発行する属性 |
| `key` | `plgg-view` | リスト要素の識別キー（並べ替え時に DOM 要素を保持） |
| `lazy(fn, arg)` | `plgg-view` | `arg` が前回と同一であれば部分ツリーの再構築を省略 |
| `mapHtml` | `plgg-view` | `Html` のメッセージ型を変換 |
| `transition`・`fadeIn`・`slideIn` | `plgg-view` | 要素の追加・削除時のトランジション |
| `renderToString` | `plgg-view` | `Html` をエスケープ済みの HTML 文字列に変換 |
| `sandbox` | `plgg-view/client` | URL 連携なしのアプリケーションをマウント |
| `application` | `plgg-view/client` | URL と状態を双方向に同期するアプリケーションをマウント |
| `cmdNone`・`cmdEffect`・`cmdBatch` | `plgg-view/client` | 副作用を表す `Cmd` の生成 |
| `subNone`・`subBatch`・`interval`・`windowEvent`・`custom` | `plgg-view/client` | イベント購読を表す `Sub` の生成 |

## URL と状態の同期

`application` は URL を状態の一部として扱います。`init` と `onUrlChange` で URL から状態を復元し、`toUrl` で状態から URL を導出します。同一オリジンのリンククリックはランタイムが捕捉し、メッセージとして `update` に届けます。ブラウザーの戻る・進む操作で前の状態に戻れるほか、URL を共有すれば同じ画面を再現できます。クエリ文字列の解析・生成には `plgg-router` の `parseQuery`・`serializeQuery` を組み合わせます。

## 注意

- 実験的なパッケージです。公開 API は変更されることがあります。
- JSX には対応していません。要素はすべて関数呼び出しで記述します。
- SSR ハイドレーションはありません。ブラウザー起動時は `init` の状態から描画します。
- `lazy` を適用したリスト要素では、`key` で並べ替えを追跡しません。

## 関連

- [plgg](/packages/plgg/)
- [plggmatic](/packages/plggmatic/)
- [plgg-flow](/packages/plgg-flow/)
