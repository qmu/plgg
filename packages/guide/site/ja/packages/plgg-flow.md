# plgg-flow

3D 座標を持つ有向グラフを、`plgg-view` の SVG として表示・対話編集するライブラリです。ノードの追加・移動・削除、ポート間の接続、パン・ズーム・視点の回転に対応しています。データフロー図、依存関係グラフ、パイプラインエディターのように、ノードとエッジを視覚的に編集する UI に使います。

```plgg-flow
node Src at -224 -50 label "createFlow / DSL"
node Flow at -48 -50 label "Flow"
node View at 208 -50 label "flowView"
node Board at 208 -140 label "plgg-board 投影"
node Html at 208 50 label "Html<Change>"
node Ev at 208 150 label "画面のイベント"
node Ch at -48 150 label "Change"
node Ops at -224 150 label "connect / addNode"
Src -> Flow
Flow -> View
View -> Board
View -> Html
Html -> Ev
Ev -> Ch "Msg = Change"
Ops -> Ch
Ch -> Flow "適用"
```

画面上のユーザー操作もプログラムからの編集も、すべて同じ `Change`（`Flow => Flow` の変換関数）として表現され、`Flow` に適用されます。3D から 2D への投影計算は `plgg-board` が担います。

## インストール

```sh
npm install plgg plgg-view plgg-board plgg-flow
```

## 使い方

### グラフを作成する

`createFlow` にノードとエッジを渡すと、エディターの状態 `Flow` が作られます。各ノードは ID、ラベル、3D 座標 `position` を持ちます。

### `plgg-flow-pipeline.ts`

```ts
import { createFlow, type Flow } from "plgg-flow";

export const pipeline: Flow = createFlow({
  nodes: [
    {
      id: "fetch",
      label: "取得",
      position: { x: 0, y: 0, z: 0 },
    },
    {
      id: "parse",
      label: "解析",
      position: { x: 220, y: 0, z: 0 },
    },
    {
      id: "store",
      label: "保存",
      position: { x: 440, y: 0, z: 0 },
    },
  ],
  edges: [{ source: "fetch", target: "parse" }],
});
```

### 状態を更新する

編集操作はすべて `(flow: Flow) => Flow` の型を持つ純粋関数 `Change` です。元の `Flow` は変更せず、新しい `Flow` を返します。

```ts
import assert from "node:assert/strict";
import { pipe } from "plgg";
import { addNode, connect, renameLabel, selectedNodes } from "plgg-flow";
import { pipeline } from "./plgg-flow-pipeline.ts";

const edited = pipe(
  pipeline,
  connect("parse"),
  connect("store"),
  renameLabel("store", "DB に保存"),
  addNode({
    id: "log",
    label: "記録",
    position: { x: 440, y: 160, z: 0 },
  }),
);

assert.deepEqual(
  edited.edges.map((e) => `${e.source}->${e.target}`),
  ["fetch->parse", "parse->store"],
);
assert.equal(
  edited.nodes.find((n) => n.id === "store")?.label,
  "DB に保存",
);
assert.deepEqual(selectedNodes(edited), ["log"]);
assert.equal(pipeline.edges.length, 1);
```

`connect` は 1 回目の呼び出しで接続元を選び、2 回目で接続先を確定してエッジを追加します。画面上でポートを順にクリックしたときと同じ遷移です。`addNode` は追加したノードを選択状態にします。

### 画面に組み込む

`flowView(flow)` は `Html<Change>` を返します。UI イベントが発行するメッセージ自体が `Change` 関数になっているため、`update` では受け取った `change` を現在の `flow` に適用するだけで済みます。

### `plgg-flow-editor.ts`

```ts
import { cmdNone, type Cmd, type Sandbox } from "plgg-view/client";
import { flowView, type Change, type Flow } from "plgg-flow";
import { pipeline } from "./plgg-flow-pipeline.ts";

const update = (
  change: Change,
  flow: Flow,
): readonly [Flow, Cmd<Change>] => [
  change(flow),
  cmdNone(),
];

export const editor: Sandbox<Flow, Change> = {
  init: [pipeline, cmdNone()],
  update,
  view: flowView,
};
```

ブラウザーでは `sandbox(editor)(document.getElementById("app"))` でマウントします。描画処理は DOM に依存しない純粋関数であるため、サーバーサイドでそのまま SVG 文字列として出力できます。

```ts
import assert from "node:assert/strict";
import { renderToString } from "plgg-view";
import { editor } from "./plgg-flow-editor.ts";

const [flow] = editor.init;
const svg = renderToString(editor.view(flow));
assert.match(svg, /^<svg /);
assert.match(svg, /取得/);
```

### グラフ構造を検査する

`reachable` は指定したノードから到達可能なノード集合を返します。`acyclicConnection` は、新しいエッジを追加しても閉路（サイクル）が生じないかを判定します。

```ts
import assert from "node:assert/strict";
import { acyclicConnection, reachable } from "plgg-flow";
import { pipeline } from "./plgg-flow-pipeline.ts";

assert.deepEqual(
  [...reachable(pipeline, "fetch")],
  ["fetch", "parse"],
);
assert.equal(
  acyclicConnection(
    { source: "parse", target: "fetch" },
    pipeline,
  ),
  false,
);
```

## キーボード・ポインター操作

| 操作 | 動作 |
| --- | --- |
| 背景をドラッグ | パン（平行移動） |
| ⌘（Ctrl）＋ドラッグ | 視点の回転（傾きに応じて遠近感が変化） |
| ホイール | ポインター位置を中心にズーム |
| Tab・Enter | ノードやポート間のフォーカス移動、選択・接続 |
| 矢印・Alt＋上下 | 選択ノードの移動（Alt＋上下は奥行きの Z 方向） |
| Home・Escape | 全体が収まる位置へリセット・選択解除 |

タッチ操作では、1 本指でパン、2 本指の同方向ドラッグで視点回転、ピンチ操作でズームを行います。

## 主な API

| 名前 | 内容 |
| --- | --- |
| `createFlow` | ノードとエッジから初期状態 `Flow` を作成 |
| `Flow`・`FlowNode`・`Edge`・`Graph`・`Change` | グラフの状態と変更操作の型 |
| `flowView` | `Flow` を `Html<Change>` の SVG として描画 |
| `addNode`・`deleteSelected`・`renameLabel`・`resizeNode` | ノードの追加・削除・ラベル変更・サイズ変更 |
| `connect`・`disconnect`・`replaceEndpoint`・`insertOnEdge` | エッジの接続・切断・端点変更・途中挿入 |
| `selectNodes`・`selectArea`・`selectedNodes`・`selectedEdges` | 選択状態の更新と取得 |
| `fitFlow`・`zoom`・`wheelZoom`・`front` | 表示範囲の調整とカメラ操作 |
| `reachable`・`acyclicConnection`・`limitOutputs` | 到達可能性と接続制約の検査 |
| `splitEdge`・`bypassNode` | エッジの分割と中間ノードのバイパス |

さらに、機能ごとのサブパスを個別にインポートできます。

| サブパス | 内容 |
| --- | --- |
| `plgg-flow/autoLayout`・`plgg-flow/layout` | 階層レイアウト、放射状レイアウト、ノード重なりの解消 |
| `plgg-flow/hierarchy` | グループの入れ子とグループ配下（子孫を含む）の操作 |
| `plgg-flow/topology` | 入出力エッジの検索インデックス、強連結成分、最短経路 |
| `plgg-flow/edits` | 部分グラフのコピー＆ペースト、整列、向き反転 |
| `plgg-flow/revisions` | 差分の抽出、逆パッチ、3 方向マージ |
| `plgg-flow/interchange` | バージョン付き JSON の入出力、React Flow 形式からの移行 |
| `plgg-flow/storage`・`plgg-flow/imageExport` | IndexedDB への保存、SVG / PNG 画像の書き出し |

3D 座標・カメラ・投影の幾何計算は、DOM 非依存の [plgg-board](/packages/plgg-board/) に分離されています。

ブラウザー上で実際に操作できるサンプルは [plgg-flow のドキュメントとデモ](https://plgg-flow.qmu.co.jp/) を参照してください。

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

## 関連

- [plgg-board](/packages/plgg-board/)
- [plgg-view](/packages/plgg-view/)
