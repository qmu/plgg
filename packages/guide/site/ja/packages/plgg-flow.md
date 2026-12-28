# plgg-flow

3D 座標を持つ有向グラフを、`plgg-view` の SVG として表示・対話編集するライブラリです。ノードの追加・移動・削除、ポート間の接続、パン・ズーム・視点の回転に対応しています。データフロー図、依存関係グラフ、パイプラインエディターのように、ノードと接続を視覚的に編集する UI に使います。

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

## 関係から配置する

座標（`at`）を一つも書かない図は、書かれた関係から自動で配置されます。関係は 3 種類です。

- **包含**：`node A in B` と書くと、A は B の枠の中に入ります。枠は中身に合わせた大きさになり、入れ子にできます。
- **主従**：接続に `rel=sub` を付けると、接続先は接続元の従として、主の流れから外れて主のすぐ脇に置かれます。
- **流れ・親子**：それ以外の接続です。流れは一方向にそろい、木は木の形に、輪は折り返して描かれます。

向きは書きません。読む列の幅で最も大きく描ける向きが選ばれ、狭い画面では縦に組み直されます。ここからの 10 例は、どれも座標を書いていません。各例は、上が書いた DSL、下がそこから描かれた図です。

### 1. 組織図（親子）

```text
社長 -> 営業本部
社長 -> 開発本部
社長 -> 管理本部
営業本部 -> 東日本営業部
営業本部 -> 西日本営業部
開発本部 -> 製品開発部
開発本部 -> 基盤開発部
開発本部 -> 品質保証部
管理本部 -> 経理部
管理本部 -> 人事部
```

```plgg-flow
社長 -> 営業本部
社長 -> 開発本部
社長 -> 管理本部
営業本部 -> 東日本営業部
営業本部 -> 西日本営業部
開発本部 -> 製品開発部
開発本部 -> 基盤開発部
開発本部 -> 品質保証部
管理本部 -> 経理部
管理本部 -> 人事部
```

### 2. 入れ子の包含

```text
node クラウド group
node 東京 label "東京リージョン" in クラウド
node 大阪 label "大阪リージョン" in クラウド
node VPC1 label "本番 VPC" in 東京
node 公開 label "公開サブネット" in VPC1
node 非公開 label "非公開サブネット" in VPC1
node LB label "ロードバランサー" in 公開
node Web1 label "Web 1" in 非公開
node Web2 label "Web 2" in 非公開
node 退避 label "退避用 VPC" in 大阪
node 写し label "バックアップ" in 退避
LB -> Web1
LB -> Web2
Web1 -> 写し
```

```plgg-flow
node クラウド group
node 東京 label "東京リージョン" in クラウド
node 大阪 label "大阪リージョン" in クラウド
node VPC1 label "本番 VPC" in 東京
node 公開 label "公開サブネット" in VPC1
node 非公開 label "非公開サブネット" in VPC1
node LB label "ロードバランサー" in 公開
node Web1 label "Web 1" in 非公開
node Web2 label "Web 2" in 非公開
node 退避 label "退避用 VPC" in 大阪
node 写し label "バックアップ" in 退避
LB -> Web1
LB -> Web2
Web1 -> 写し
```

### 3. データベースの主従

```text
node 主DB label "主データベース"
node 従1 label "読み取り用の写し 1"
node 従2 label "読み取り用の写し 2"
node 検索 label "検索の写し"
アプリ -> 主DB
主DB -> 従1 rel=sub
主DB -> 従2 rel=sub
主DB -> 検索 rel=sub
主DB -> 集計
集計 -> 帳票
```

```plgg-flow
node 主DB label "主データベース"
node 従1 label "読み取り用の写し 1"
node 従2 label "読み取り用の写し 2"
node 検索 label "検索の写し"
アプリ -> 主DB
主DB -> 従1 rel=sub
主DB -> 従2 rel=sub
主DB -> 検索 rel=sub
主DB -> 集計
集計 -> 帳票
```

### 4. 状態の遷移（輪）

```text
待機 -> 読み込み中
読み込み中 -> 表示中
読み込み中 -> 失敗
失敗 -> 読み込み中 "再試行"
表示中 -> 編集中
編集中 -> 保存中
保存中 -> 表示中
保存中 -> 失敗
表示中 -> 終了
```

```plgg-flow
待機 -> 読み込み中
読み込み中 -> 表示中
読み込み中 -> 失敗
失敗 -> 読み込み中 "再試行"
表示中 -> 編集中
編集中 -> 保存中
保存中 -> 表示中
保存中 -> 失敗
表示中 -> 終了
```

### 5. 部署をまたぐ業務の流れ

```text
node 営業 group
node 倉庫 group
node 経理 group
node 受注 in 営業
node 見積 in 営業
node 在庫確認 in 倉庫
node 出荷 in 倉庫
node 請求 in 経理
node 入金確認 in 経理
見積 -> 受注
受注 -> 在庫確認
在庫確認 -> 出荷
出荷 -> 請求
請求 -> 入金確認
```

```plgg-flow
node 営業 group
node 倉庫 group
node 経理 group
node 受注 in 営業
node 見積 in 営業
node 在庫確認 in 倉庫
node 出荷 in 倉庫
node 請求 in 経理
node 入金確認 in 経理
見積 -> 受注
受注 -> 在庫確認
在庫確認 -> 出荷
出荷 -> 請求
請求 -> 入金確認
```

### 6. 枝分かれと合流（CI）

```text
取得 -> 依存の導入
依存の導入 -> 型検査
依存の導入 -> 単体テスト
依存の導入 -> 整形の確認
依存の導入 -> ビルド
ビルド -> 結合テスト
型検査 -> 判定
単体テスト -> 判定
整形の確認 -> 判定
結合テスト -> 判定
判定 -> 公開
```

```plgg-flow
取得 -> 依存の導入
依存の導入 -> 型検査
依存の導入 -> 単体テスト
依存の導入 -> 整形の確認
依存の導入 -> ビルド
ビルド -> 結合テスト
型検査 -> 判定
単体テスト -> 判定
整形の確認 -> 判定
結合テスト -> 判定
判定 -> 公開
```

### 7. 包含と主従（コンテナの相乗り）

```text
node 集団 label "クラスター" group
node 節1 label "ノード 1" in 集団
node 節2 label "ノード 2" in 集団
node 注文 label "注文 Pod" in 節1
node 注文本体 label "注文サービス" in 注文
node 代理1 label "通信代理" in 注文
node 記録1 label "ログ収集" in 注文
node 在庫 label "在庫 Pod" in 節2
node 在庫本体 label "在庫サービス" in 在庫
node 代理2 label "通信代理" in 在庫
注文本体 -> 代理1 rel=sub
注文本体 -> 記録1 rel=sub
在庫本体 -> 代理2 rel=sub
注文本体 -> 在庫本体
```

```plgg-flow
node 集団 label "クラスター" group
node 節1 label "ノード 1" in 集団
node 節2 label "ノード 2" in 集団
node 注文 label "注文 Pod" in 節1
node 注文本体 label "注文サービス" in 注文
node 代理1 label "通信代理" in 注文
node 記録1 label "ログ収集" in 注文
node 在庫 label "在庫 Pod" in 節2
node 在庫本体 label "在庫サービス" in 在庫
node 代理2 label "通信代理" in 在庫
注文本体 -> 代理1 rel=sub
注文本体 -> 記録1 rel=sub
在庫本体 -> 代理2 rel=sub
注文本体 -> 在庫本体
```

### 8. 共有される依存（格子）

```text
アプリ -> 画面
アプリ -> 通信
画面 -> 部品集
画面 -> 状態管理
通信 -> 状態管理
通信 -> 型定義
部品集 -> 型定義
状態管理 -> 型定義
部品集 -> 色の定義
```

```plgg-flow
アプリ -> 画面
アプリ -> 通信
画面 -> 部品集
画面 -> 状態管理
通信 -> 状態管理
通信 -> 型定義
部品集 -> 型定義
状態管理 -> 型定義
部品集 -> 色の定義
```

### 9. 一つの親に多くの子

```text
node 根 label "/"
根 -> bin
根 -> etc
根 -> home
根 -> lib
根 -> opt
根 -> srv
根 -> tmp
根 -> usr
根 -> var
home -> alice
home -> bob
var -> log
var -> cache
```

```plgg-flow
node 根 label "/"
根 -> bin
根 -> etc
根 -> home
根 -> lib
根 -> opt
根 -> srv
根 -> tmp
根 -> usr
根 -> var
home -> alice
home -> bob
var -> log
var -> cache
```

### 10. つながらない複数のまとまり

```text
注文 -> 決済
決済 -> 発送
問い合わせ -> 一次対応
一次対応 -> 専門対応
一次対応 -> 回答
専門対応 -> 回答
node 監視 label "監視の主"
監視 -> 予備 rel=sub
node 用語集
```

```plgg-flow
注文 -> 決済
決済 -> 発送
問い合わせ -> 一次対応
一次対応 -> 専門対応
一次対応 -> 回答
専門対応 -> 回答
node 監視 label "監視の主"
監視 -> 予備 rel=sub
node 用語集
```

## 線の端の形

接続の両端には、`start=`（接続元の端）と `end=`（接続先の端）で形を付けられます。何も書かなければ、接続先の端に矢印が付きます。形ごとに、よく使われる意味があります。

| 形 | 書き方 | よく使われる意味 |
|---|---|---|
| 塗りの矢印 | `arrow` | 流れ、向き |
| 線の矢印 | `open` | 依存、参照 |
| 白抜きの三角 | `triangle` | 汎化（継承） |
| 白抜きのひし形 | `diamond` | 集約 |
| 塗りのひし形 | `filled-diamond` | 合成 |
| 塗りの丸 | `dot` | 起点 |
| 白抜きの丸 | `circle` | 0 個もありうる |
| 横棒 | `bar` | ちょうど 1 つ |
| 鳥の足 | `crow` | 多 |
| なし | `none` | 印を付けない |

```text
顧客 -> 注文 start=bar end=crow
注文 -> 明細 start=filled-diamond end=crow
注文 -> 配送先 start=diamond end=circle
個人顧客 -> 顧客 end=triangle
法人顧客 -> 顧客 end=triangle
注文 -> 決済 end=open
```

```plgg-flow
顧客 -> 注文 start=bar end=crow
注文 -> 明細 start=filled-diamond end=crow
注文 -> 配送先 start=diamond end=circle
個人顧客 -> 顧客 end=triangle
法人顧客 -> 顧客 end=triangle
注文 -> 決済 end=open
```

## キーボード・ポインター操作

| 操作 | 動作 |
| --- | --- |
| 背景をドラッグ | パン（平行移動） |
| ⌘（Ctrl）+ドラッグ | 視点の回転（傾きに応じて遠近感が変化） |
| ホイール | ポインター位置を中心にズーム |
| Tab・Enter | ノードやポート間のフォーカス移動、選択・接続 |
| 矢印・Alt+上下 | 選択ノードの移動（Alt+上下は奥行きの Z 方向） |
| Home・Escape | 全体が収まる位置へリセット・選択解除 |

タッチ操作では、1 本指でパン、2 本指の同方向ドラッグで視点回転、ピンチ操作でズームします。

## 主な API

| 名前 | 内容 |
| --- | --- |
| `createFlow` | ノードとエッジから初期状態 `Flow` を作成 |
| `Flow`・`FlowNode`・`Edge`・`Graph`・`Change` | グラフの状態と変更操作の型 |
| `flowView` | `Flow` を `Html<Change>` の SVG として描画 |
| `addNode`・`deleteSelected`・`renameLabel`・`resizeNode` | ノードの追加・削除・ラベル変更・サイズ変更 |
| `connect`・`disconnect`・`replaceEndpoint`・`insertOnEdge` | エッジの接続・切断・端点変更・途中挿入 |
| `selectNodes`・`selectArea`・`selectedNodes`・`selectedEdges` | 選択状態の更新と取得 |
| `fitWidth`・`reflow` | 指定した幅への収め直し。文字が小さくなりすぎる幅ではカードを狭めて縦に積み、接続線を引き直す |
| `fitFlow`・`zoom`・`wheelZoom`・`front` | 表示範囲の調整とカメラ操作 |
| `reachable`・`acyclicConnection`・`limitOutputs` | 到達可能性と接続制約の検査 |
| `splitEdge`・`bypassNode` | エッジの分割と中間ノードのバイパス |

さらに、機能ごとのサブパスを個別にインポートできます。

| サブパス | 内容 |
| --- | --- |
| `plgg-flow/autoLayout`・`plgg-flow/layout` | 階層レイアウト、放射状レイアウト、ノード重なりの解消 |
| `plgg-flow/hierarchy` | グループの入れ子とグループ配下（子孫を含む）の操作 |
| `plgg-flow/topology` | 入出力エッジの検索インデックス、強連結成分、最短経路 |
| `plgg-flow/edits` | 部分グラフのコピー&ペースト、整列、向き反転 |
| `plgg-flow/revisions` | 差分の抽出、逆パッチ、3 方向マージ |
| `plgg-flow/interchange` | バージョン付き JSON の入出力、React Flow 形式からの移行 |
| `plgg-flow/storage`・`plgg-flow/imageExport` | IndexedDB への保存、SVG / PNG 画像の書き出し |

3D 座標・カメラ・投影の幾何計算は、DOM 非依存の [plgg-board](/packages/plgg-board/) に分離されています。

ブラウザー上で実際に操作できるサンプルは [plgg-flow のドキュメントとデモ](https://plgg-flow.qmu.co.jp/)を参照してください。

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

## 関連

- [plgg-board](/packages/plgg-board/)
- [plgg-view](/packages/plgg-view/)
