# plgg-board

3D の座標とカメラの計算を行うライブラリーです。点を画面に投影し、カメラを回し、図形を奥から順に描いた SVG を作ります。DOM に依存しないので、ブラウザーでもサーバーでも動きます。[plgg-flow](/packages/plgg-flow/) はこのパッケージで図を描いています。

```plgg-flow
node Front at -200 -50 label "frontCamera"
node Ops at -210 40 label "orbit/pan/zoomAt/fit"
node Cam at 10 -50 label "Camera"
node Scene at -200 -140 label "場面 box/面/線"
node Proj at 10 40 label "project"
node Render at 10 -140 label "render"
node Shapes at 195 -50 label "図形 (奥→手前)"
node Svg at 195 -140 label "toSvg"
node Pick at 195 40 label "pick → id"
Front -> Cam
Ops -> Cam "新しいカメラ"
Cam -> Proj
Cam -> Render
Scene -> Render
Render -> Shapes
Shapes -> Svg
Shapes -> Pick
```

カメラは値で、操作はどれも新しいカメラを返します。`render` は場面とカメラから奥から順の図形を作り、それを `toSvg` で描くか `pick` で当たり判定に使います。

## インストール

```sh
npm install plgg plgg-board
```

## 使い方

### カメラと投影

カメラは `yaw`（左右の回転）、`pitch`（上下の回転）、`scale`（拡大率）、`origin`（画面上の原点）を持つ値です。`frontCamera` は正面から見る平行投影のカメラを作ります。`orbit`・`pan`・`zoomAt` はカメラを受け取って新しいカメラを返す関数です。

```ts
import assert from "node:assert/strict";
import { pipe } from "plgg";
import { frontCamera, orbit, pan, project } from "plgg-board";

const camera = frontCamera({ x: 100, y: 50 });
const point = { x: 10, y: 20, z: 5 };

// 正面から見ると、x と y は原点からずれるだけ
assert.deepEqual(project(camera)(point), {
  x: 110,
  y: 70,
  z: 5,
});

// 90 度回すと、奥行きの z が横の位置になる
const turned = pipe(
  camera,
  orbit(Math.PI / 2, 0),
  pan(0, 10),
);
const seen = project(turned)(point);
assert.equal(Math.round(seen.x), 105);
assert.equal(Math.round(seen.y), 80);
```

### 全体を収める

`fit` は、点の集まりが指定した大きさの枠に収まるカメラを返します。点が一つも無いときは `None` です。

```ts
import assert from "node:assert/strict";
import { isSome } from "plgg";
import { fit, frontCamera } from "plgg-board";

const framed = fit(
  [
    { x: 0, y: 0, z: 0 },
    { x: 100, y: 100, z: 0 },
  ],
  { x: 400, y: 300 },
  20,
)(frontCamera({ x: 0, y: 0 }));

assert.ok(isSome(framed));
if (isSome(framed)) {
  assert.equal(framed.content.scale, 2.6);
}
assert.ok(
  !isSome(fit([], { x: 400, y: 300 }, 20)(
    frontCamera({ x: 0, y: 0 }),
  )),
);
```

### 立体を描く

`render` は、立体・面・線・印・ラベルからなる場面をカメラで描きます。結果は奥から順に並んだ図形で、`toSvg` で SVG の文字列にできます。`pick` は画面上の点にある図形の `id` を返します。

```ts
import assert from "node:assert/strict";
import { isSome } from "plgg";
import { box, frontCamera, pick, render, toSvg } from "plgg-board";

const drawing = render(
  {
    solids: [
      box(
        { x: 0, y: 0, z: 0 },
        { x: 96, y: 48, z: 24 },
        { id: "body", style: "wood" },
      ),
    ],
    sheets: [],
    lines: [],
    marks: [],
    labels: [],
  },
  frontCamera({ x: 0, y: 0 }),
  { direction: { x: 0.5, y: 1, z: -0.3 } },
);

const hit = pick(drawing, { x: 0, y: 0 });
assert.ok(isSome(hit) && hit.content === "body");

const svg = toSvg(drawing, {
  wood: "fill:tan",
  silhouette: "stroke:black;fill:none",
  hidden: "display:none",
});
assert.match(svg, /^<svg /);
assert.match(svg, /data-id="body"/);
```

場面の要素にはそれぞれ一意の `id` と、CSS のスタイル名 `style` を付けます。`toSvg` の第 2 引数で、スタイル名ごとの CSS を渡します。場面は変更せずに使い回します。カメラだけが変わるときは、前回の計算を再利用します。

ワールド座標の上向きは Y の負の方向です。光の向きは `direction` で指定し、立体に `casts`、面に `receives` を付けると影が落ちます。

## 主な API

| 名前 | 内容 |
| --- | --- |
| `Point`・`Point3`・`Camera` | 2D と 3D の点、カメラ |
| `frontCamera` | 正面から見るカメラ |
| `orbit`・`pan`・`zoomAt` | カメラを回す・動かす・点を中心に拡大する |
| `orbitAround` | 指定した点が画面上で動かないように回す |
| `project`・`unproject` | 点を画面に投影する・画面上の点をワールド座標に戻す |
| `projectedScale` | ある奥行きでの拡大率 |
| `worldDelta` | 画面上の移動量をワールド座標の移動量に変える |
| `fit` | 点の集まりを枠に収めるカメラ |
| `pickPlane` | 画面上の点から、座標軸に沿った平面上の点を求める |
| `facingXYPlane` | XY 平面がカメラのどちらを向いているか |
| `box`・`slab`・`quad` | 立体と面を作る |
| `render`・`pick`・`toSvg` | 場面を描く、図形を選ぶ、SVG にする |
| `projectStroke`・`projectLayer` | 線と、ラベルなどの点を奥から順に投影する |
| `drawWireframe` | 線を描く関数を渡して、ワイヤーフレームを描く |
| `strokePath` | 描いた線を、交差の切れ目を入れた SVG のパスにする |

## 関連

- [plgg-flow](/packages/plgg-flow/)
- [plgg](/packages/plgg/)
