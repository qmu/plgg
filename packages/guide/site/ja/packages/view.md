# 画面

| パッケージ | 役割 |
| --- | --- |
| `plgg-view` | ブラウザーの画面を Elm Architecture で書きます。型付きの `Html<Msg>`、画面のランタイム、サーバー側の描画（`renderToString`）。 |
| `plggmatic` | 列を横に並べる画面のための UI フレームワーク。配色、レイアウト、基本の部品を `Html` を返す関数として提供します。 |
| `plgg-flow` | 3D 座標を持つ有向グラフを、`plgg-view` の SVG として表示・編集します。 |

```sh
npm install plgg plgg-view
```

## Elm Architecture

画面は三つの純粋な関数で書きます。

| 名前 | 型 | 役割 |
| --- | --- | --- |
| `init` | `[Model, Cmd<Msg>]` | 最初の状態 |
| `update` | `(msg, model) => [Model, Cmd<Msg>]` | メッセージを受けて次の状態を返す |
| `view` | `(model) => Html<Msg>` | 状態から画面を作る |

状態を書き換えるコードも、DOM を操作するコードも書きません。ボタンが押されると `onClick` に渡したメッセージが `update` に届き、ランタイムが新しい `view` を描き直します。

### `counter.ts`

```ts
import { el, onClick, text, type Html } from "plgg-view";
import {
  cmdNone,
  type Cmd,
  type Sandbox,
} from "plgg-view/client";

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

ブラウザーでは `sandbox(counter)(document.getElementById("app"))` で表示します。

## 描画を確かめる

`view` と `update` は純粋な関数なので、ブラウザーが無くても確かめられます。`renderToString` はサーバー側の描画にも使えます。

```ts
import assert from "node:assert/strict";
import { renderToString } from "plgg-view";
import { counter } from "./counter.ts";

const [start] = counter.init;
const [next] = counter.update("inc", start);
assert.equal(next.count, 1);
assert.match(
  renderToString(counter.view(next)),
  /<h1>count: 1<\/h1>/,
);
```

## URL と状態

`plgg-view/client` の `application` は、URL を状態に含めます。`init` と `onUrlChange` で URL から状態を作り、`toUrl` で状態から URL を作ります。戻るボタンで前の状態に戻れ、URL を共有すれば同じ画面を開けます。クエリ文字列は `plgg-router` の `parseQuery`・`serializeQuery` で扱います。

## plggmatic

plggmatic は、画面を縦の列（ペイン）の並びとして作るフレームワークです。列は横に増えていき、横にスクロールして行き来します。部品はすべて `Html` を返す関数で、明るい配色と暗い配色を型で切り替えます。

部品の一覧と使い方は [plggmatic のリファレンス](https://plggmatic.qmu.co.jp/) にあります。

## plgg-flow

3D 座標を持つノードとエッジを、`plgg-view` の SVG として描きます。ノードの追加・移動・削除、ポート間の接続、パン・ズーム・回転、Undo/Redo、画像や CSV への書き出しができます。`createFlow` にノードとエッジを渡し、`flowView` が返す `Html` を画面に組み込みます。座標と投影の計算は、DOM に依存しない `plgg-board` に分けてあります。

実際に操作できる例は [plgg-flow のデモ](https://plgg-flow.qmu.co.jp/) にあります。

## 次に読む

- [文書とサイト](/packages/docs/)
