# plgg-board

A library for 3D coordinates and camera math. It projects points onto the screen, rotates the camera, and draws shapes into SVG in back-to-front order. It has no DOM dependency, so it runs in the browser and on the server. [plgg-flow](/packages/plgg-flow/) draws its diagrams with it.

```plgg-flow
node Front at -200 -50 label "frontCamera"
node Ops at -210 40 label "orbit/pan/zoomAt/fit"
node Cam at 10 -50 label "Camera"
node Scene at -200 -140 label "scene box/face/line"
node Proj at 10 40 label "project"
node Render at 10 -140 label "render"
node Shapes at 195 -50 label "shapes back→front"
node Svg at 195 -140 label "toSvg"
node Pick at 195 40 label "pick → id"
Front -> Cam
Ops -> Cam "new camera"
Cam -> Proj
Cam -> Render
Scene -> Render
Render -> Shapes
Shapes -> Svg
Shapes -> Pick
```

A camera is a value, and every operation returns a new one. `render` turns a scene and a camera into back-to-front shapes, which `toSvg` draws and `pick` hit-tests.

## Install

```sh
npm install plgg plgg-board
```

## Usage

### Camera and projection

A camera is a value with `yaw` (left-right rotation), `pitch` (up-down rotation), `scale`, and `origin` (the origin on screen). `frontCamera` makes an orthographic camera looking from the front. `orbit`, `pan` and `zoomAt` take a camera and return a new one.

```ts
import assert from "node:assert/strict";
import { pipe } from "plgg";
import { frontCamera, orbit, pan, project } from "plgg-board";

const camera = frontCamera({ x: 100, y: 50 });
const point = { x: 10, y: 20, z: 5 };

// From the front, x and y are only offset by the origin
assert.deepEqual(project(camera)(point), {
  x: 110,
  y: 70,
  z: 5,
});

// Turned by 90 degrees, depth z becomes the horizontal position
const turned = pipe(
  camera,
  orbit(Math.PI / 2, 0),
  pan(0, 10),
);
const seen = project(turned)(point);
assert.equal(Math.round(seen.x), 105);
assert.equal(Math.round(seen.y), 80);
```

### Framing everything

`fit` returns a camera that fits a set of points into a frame of the given size. With no points it returns `None`.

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

### Drawing solids

`render` draws a scene of solids, sheets, lines, marks and labels through a camera. The result is a list of shapes in back-to-front order, and `toSvg` writes it as an SVG string. `pick` returns the `id` of the shape at a point on screen.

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

Give every item in a scene a unique `id` and a CSS style name, `style`. The second argument of `toSvg` maps each style name to CSS. Keep scenes immutable and reuse them: when only the camera changes, the previous computation is reused.

World up is negative Y. The light direction is set with `direction`; set `casts` on a solid and `receives` on a surface to cast shadows.

## Main API

| Name | Description |
| --- | --- |
| `Point`, `Point3`, `Camera` | 2D and 3D points; the camera |
| `frontCamera` | A camera looking from the front |
| `orbit`, `pan`, `zoomAt` | Rotate, move, or zoom the camera around a point |
| `orbitAround` | Rotate so that a given point stays put on screen |
| `project`, `unproject` | Project a point onto the screen; map a screen point back to world coordinates |
| `projectedScale` | The scale at a given depth |
| `worldDelta` | Converts a movement on screen into a movement in world coordinates |
| `fit` | A camera that fits a set of points into a frame |
| `pickPlane` | Finds the point on an axis-aligned plane under a screen point |
| `facingXYPlane` | Which way the XY plane faces the camera |
| `box`, `slab`, `quad` | Build solids and sheets |
| `render`, `pick`, `toSvg` | Draw a scene, pick a shape, write SVG |
| `projectStroke`, `projectLayer` | Project lines, and anchors such as labels, in back-to-front order |
| `drawWireframe` | Draws a wireframe through a line-drawing function you pass |
| `strokePath` | Turns drawn lines into SVG paths with gaps cut at crossings |

## Related

- [plgg-flow](/packages/plgg-flow/)
- [plgg](/packages/plgg/)
