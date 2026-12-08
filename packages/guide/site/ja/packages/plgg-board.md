# plgg-board

3D 座標とカメラ投影を計算する幾何・描画ライブラリです。3D 空間の点を画面座標へ投影し、カメラを回転させ、図形を奥から手前へ並べた SVG を出力します。DOM に依存しないため、ブラウザーでもサーバーでも動作します。[plgg-flow](/packages/plgg-flow/) の 3D グラフ描画もこのパッケージの上に構築されています。

```plgg-flow
node Front at -200 -50 label "frontCamera"
node Ops at -210 40 label "orbit / pan / zoomAt / fit"
node Cam at 10 -50 label "Camera"
node Scene at -200 -140 label "シーン（立体・面・線）"
node Proj at 10 40 label "project"
node Render at 10 -140 label "render"
node Shapes at 195 -50 label "図形（奥 → 手前）"
node Svg at 195 -140 label "toSvg"
node Pick at 195 40 label "pick → id"
Front -> Cam
Ops -> Cam
Cam -> Proj
Cam -> Render
Scene -> Render
Render -> Shapes
Shapes -> Svg
Shapes -> Pick
```

カメラはイミュータブルな値であり、`orbit` や `pan` などの操作はすべて新しい `Camera` を返します。`render` はシーンとカメラから奥行き順に整列された 2D 図形を生成し、それを `toSvg` で SVG 文字列にするか、`pick` でポインター位置の当たり判定に使います。

## インストール

```sh
npm install plgg plgg-board
```

## 使い方

### カメラと投影

`Camera` は `yaw`（水平回転）、`pitch`（仰角回転）、`scale`（拡大率）、`origin`（画面上の原点）を持つ値です。`frontCamera` は正面から見下ろす平行投影カメラを作成します。`orbit`・`pan`・`zoomAt` はカメラを変換するデータラストの関数です。

```ts
import assert from "node:assert/strict";
import { pipe } from "plgg";
import { frontCamera, orbit, pan, project } from "plgg-board";

const camera = frontCamera({ x: 100, y: 50 });
const point = { x: 10, y: 20, z: 5 };

// 正面から見ると、x と y は原点から平行移動するだけ
assert.deepEqual(project(camera)(point), {
  x: 110,
  y: 70,
  z: 5,
});

// 90 度回転させると、奥行きの z が横方向の位置に現れる
const turned = pipe(
  camera,
  orbit(Math.PI / 2, 0),
  pan(0, 10),
);
const seen = project(turned)(point);
assert.equal(Math.round(seen.x), 105);
assert.equal(Math.round(seen.y), 80);
```

### 点群を枠内に収める

`fit` は、与えられた 3D 点群が指定サイズのビューポートに余白付きで収まるカメラを `Option<Camera>` で返します。点が 1 つもない場合は `None` を返します。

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

### シーンを描画して当たり判定を行う

`render` は、立体（`solids`）・面（`sheets`）・線（`lines`）・マーカー（`marks`）・ラベル（`labels`）からなるシーンをカメラで投影します。結果は奥から手前の順に並んだ描画データになり、`toSvg` で SVG 文字列へ変換できます。`pick` は画面座標にある図形の `id` を `Option` で返します。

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

シーン内の各要素には一意の `id` とスタイル名 `style` を指定し、`toSvg` の第 2 引数でスタイル名に対応する CSS 宣言を渡します。シーンオブジェクトをそのまま再利用してカメラだけを更新する場合、前回の幾何計算がキャッシュから再利用されます。

ワールド座標系では Y 軸の負の方向が上向きです。光源の向きを `direction` で渡し、立体に `casts`、面に `receives` を設定すると投影された影も描画されます。

## 主な API

| 名前 | 内容 |
| --- | --- |
| `Point`・`Point3`・`Camera` | 2D 座標・3D 座標・カメラの型 |
| `frontCamera` | 正面からの平行投影カメラを作成 |
| `orbit`・`pan`・`zoomAt` | カメラの回転・平行移動・指定座標中心のズーム |
| `orbitAround` | 指定した 3D 点の画面位置を固定したまま回転 |
| `project`・`unproject` | 3D 点から画面座標への投影と逆投影 |
| `projectedScale` | 指定した奥行きにおける見かけの拡大率 |
| `worldDelta` | 画面上の移動量をワールド座標系の移動量に変換 |
| `fit` | 点群全体が枠内に収まるカメラを算出 |
| `pickPlane` | 画面座標と軸平行平面の交点を算出 |
| `facingXYPlane` | XY 平面の表裏どちらがカメラに向いているかを判定 |
| `box`・`slab`・`quad` | 直方体・厚みのある板・四角形面の生成 |
| `render`・`pick`・`toSvg` | シーンの投影、図形のヒットテスト、SVG 文字列の出力 |
| `projectStroke`・`projectLayer` | 線分群やラベル点群を奥行き順に投影 |
| `drawWireframe` | 線描画コールバックを用いたワイヤーフレーム描画 |
| `strokePath` | 交差箇所にギャップを入れた SVG パス文字列の生成 |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

## 関連

- [plgg-flow](/packages/plgg-flow/)
- [plgg](/packages/plgg/)
