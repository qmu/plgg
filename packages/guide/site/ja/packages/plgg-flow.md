# plgg-flow

3D 座標を持つ有向グラフを、`plgg-view` の SVG として表示・編集するライブラリーです。ノードの追加・移動・削除、ポート間の接続、パン・ズーム・回転ができます。処理の流れ図、依存関係の図、配線図のような、ノードとエッジで描く編集画面に使います。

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

画面の操作もコードの操作も、同じ `Change`（`Flow => Flow`）になって `Flow` に適用されます。描画は `flowView` が `plgg-board` で投影して行います。

## インストール

```sh
npm install plgg plgg-view plgg-board plgg-flow
```

## 使い方

### グラフを作る

`createFlow` にノードとエッジを渡すと、編集の状態 `Flow` ができます。ノードは ID、ラベル、3D 座標 `position` を持ちます。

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

### 状態を変える

編集の操作は、すべて `Change` という型の関数です。`Change` は `(flow: Flow) => Flow` で、元の状態は変えずに新しい状態を返します。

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

`connect` は 1 回目で接続元を選び、2 回目で接続先を選んでエッジを作ります。画面でポートを順にクリックしたときと同じ動きです。`addNode` は加えたノードを選択状態にします。

### 画面に組み込む

`flowView(flow)` は `Html<Change>` を返します。画面のイベントが出すメッセージが `Change` そのものなので、`update` はそれを今の状態に適用するだけです。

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

ブラウザーでは `sandbox(editor)(document.getElementById("app"))` で表示します。描画は純粋なので、サーバー側で SVG の文字列にもできます。

```ts
import assert from "node:assert/strict";
import { renderToString } from "plgg-view";
import { editor } from "./plgg-flow-editor.ts";

const [flow] = editor.init;
const svg = renderToString(editor.view(flow));
assert.match(svg, /^<svg /);
assert.match(svg, /取得/);
```

### グラフを調べる

`reachable` はあるノードから辿れるノードの集合を返します。`acyclicConnection` は、エッジを加えても循環ができないかを判定します。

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

## 操作

| 操作 | 内容 |
| --- | --- |
| 背景をドラッグ | パン |
| ⌘（Ctrl）＋背景をドラッグ | 視点を回す。傾くほど遠近感が強くなる |
| ホイール | カーソルを中心にズーム |
| Tab・Enter | カードとポートに移動し、選択・接続する |
| 矢印・Alt＋上下 | 選択を移動する。Alt＋上下は Z 方向 |
| Home・Escape | 全体を表示する・選択を外す |

タッチでは 1 本指でパン、2 本指を同じ方向に動かすと回転、間隔を変えるとズームします。

## 主な API

| 名前 | 内容 |
| --- | --- |
| `createFlow` | ノードとエッジから編集の状態を作る |
| `Flow`・`FlowNode`・`Edge`・`Graph`・`Change` | 状態と操作の型 |
| `flowView` | 状態を `Html<Change>` の SVG として描く |
| `addNode`・`deleteSelected`・`renameLabel`・`resizeNode` | ノードの編集 |
| `connect`・`disconnect`・`replaceEndpoint`・`insertOnEdge` | エッジの編集 |
| `selectNodes`・`selectArea`・`selectedNodes`・`selectedEdges` | 選択 |
| `fitFlow`・`zoom`・`wheelZoom`・`front` | 表示範囲とカメラ |
| `reachable`・`acyclicConnection`・`limitOutputs` | 接続の検査 |
| `splitEdge`・`bypassNode` | エッジへのノードの挿入、中間ノードの除去 |

このほか、用途ごとのモジュールを個別に読み込めます。

| 入口 | 内容 |
| --- | --- |
| `plgg-flow/autoLayout`・`plgg-flow/layout` | 接続からの階層配置、放射状の配置、重なりの解消 |
| `plgg-flow/hierarchy` | グループとネスト |
| `plgg-flow/topology` | 入出力の索引、強連結成分、最短経路 |
| `plgg-flow/edits` | 部分グラフのコピーと貼り付け、整列、反転 |
| `plgg-flow/revisions` | 差分、逆パッチ、3 方向マージ |
| `plgg-flow/interchange` | 版付き JSON の保存と読み込み、React Flow の JSON からの移行 |
| `plgg-flow/storage`・`plgg-flow/imageExport` | IndexedDB への保存、画像の書き出し |

座標・カメラ・投影の計算は、DOM に依存しない [plgg-board](/packages/plgg-board/) に分けてあります。

実際に操作できる例は [plgg-flow のデモ](https://plgg-flow.qmu.co.jp/) にあります。

## 関連

- [plgg-board](/packages/plgg-board/)
- [plgg-view](/packages/plgg-view/)
