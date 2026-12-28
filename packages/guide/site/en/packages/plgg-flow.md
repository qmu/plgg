# plgg-flow

A library that displays and edits directed graphs with 3D coordinates as `plgg-view` SVG. You can add, move and delete nodes, connect ports, and pan, zoom and rotate the view. Use it for editors drawn as nodes and edges: process flows, dependency graphs, wiring diagrams.

```plgg-flow
node Src at -224 -50 label "createFlow / DSL"
node Flow at -48 -50 label "Flow"
node View at 208 -50 label "flowView"
node Board at 208 -140 label "plgg-board projection"
node Html at 208 50 label "Html<Change>"
node Ev at 208 150 label "screen events"
node Ch at -48 150 label "Change"
node Ops at -224 150 label "connect / addNode"
Src -> Flow
Flow -> View
View -> Board
View -> Html
Html -> Ev
Ev -> Ch "Msg = Change"
Ops -> Ch
Ch -> Flow "apply"
```

Screen gestures and code calls both become the same `Change` (`Flow => Flow`) and are applied to the `Flow`. Drawing is `flowView` projecting through `plgg-board`.

## Install

```sh
npm install plgg plgg-view plgg-board plgg-flow
```

## Usage

### Creating a graph

Pass nodes and edges to `createFlow` to get the editing state, a `Flow`. A node has an ID, a label and a 3D `position`.

### `plgg-flow-pipeline.ts`

```ts
import { createFlow, type Flow } from "plgg-flow";

export const pipeline: Flow = createFlow({
  nodes: [
    {
      id: "fetch",
      label: "Fetch",
      position: { x: 0, y: 0, z: 0 },
    },
    {
      id: "parse",
      label: "Parse",
      position: { x: 220, y: 0, z: 0 },
    },
    {
      id: "store",
      label: "Store",
      position: { x: 440, y: 0, z: 0 },
    },
  ],
  edges: [{ source: "fetch", target: "parse" }],
});
```

### Changing the state

Every editing operation is a `Change`: a function `(flow: Flow) => Flow` that returns a new state and leaves the old one untouched.

```ts
import assert from "node:assert/strict";
import { pipe } from "plgg";
import { addNode, connect, renameLabel, selectedNodes } from "plgg-flow";
import { pipeline } from "./plgg-flow-pipeline.ts";

const edited = pipe(
  pipeline,
  connect("parse"),
  connect("store"),
  renameLabel("store", "Store in DB"),
  addNode({
    id: "log",
    label: "Log",
    position: { x: 440, y: 160, z: 0 },
  }),
);

assert.deepEqual(
  edited.edges.map((e) => `${e.source}->${e.target}`),
  ["fetch->parse", "parse->store"],
);
assert.equal(
  edited.nodes.find((n) => n.id === "store")?.label,
  "Store in DB",
);
assert.deepEqual(selectedNodes(edited), ["log"]);
assert.equal(pipeline.edges.length, 1);
```

The first `connect` picks the source and the second picks the target and creates the edge, just like clicking two ports in turn on screen. `addNode` selects the node it adds.

### Embedding in a screen

`flowView(flow)` returns `Html<Change>`. The messages the screen's events produce are `Change`s themselves, so `update` only applies them to the current state.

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

In the browser, show it with `sandbox(editor)(document.getElementById("app"))`. Drawing is pure, so you can also render the SVG to a string on the server.

```ts
import assert from "node:assert/strict";
import { renderToString } from "plgg-view";
import { editor } from "./plgg-flow-editor.ts";

const [flow] = editor.init;
const svg = renderToString(editor.view(flow));
assert.match(svg, /^<svg /);
assert.match(svg, /Fetch/);
```

### Inspecting the graph

`reachable` returns the set of nodes reachable from a node. `acyclicConnection` tells whether adding an edge keeps the graph free of cycles.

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

## Controls

| Input | Action |
| --- | --- |
| Drag the background | Pan |
| ⌘ (Ctrl) + drag the background | Rotate the view; perspective grows with the tilt |
| Wheel | Zoom around the cursor |
| Tab, Enter | Move to cards and ports; select and connect |
| Arrows, Alt + Up/Down | Move the selection; Alt + Up/Down moves along Z |
| Home, Escape | Show everything; clear the selection |

On touch, one finger pans, two fingers moving together rotate, and changing their distance zooms.

## Main API

| Name | Description |
| --- | --- |
| `createFlow` | Builds the editing state from nodes and edges |
| `Flow`, `FlowNode`, `Edge`, `Graph`, `Change` | State and operation types |
| `flowView` | Draws the state as `Html<Change>` SVG |
| `addNode`, `deleteSelected`, `renameLabel`, `resizeNode` | Edit nodes |
| `connect`, `disconnect`, `replaceEndpoint`, `insertOnEdge` | Edit edges |
| `selectNodes`, `selectArea`, `selectedNodes`, `selectedEdges` | Selection |
| `fitWidth`, `reflow` | Fit a given width; where the words would get too small, cards narrow and stack and the wires are routed again |
| `fitFlow`, `zoom`, `wheelZoom`, `front` | Framing and camera |
| `reachable`, `acyclicConnection`, `limitOutputs` | Connection checks |
| `splitEdge`, `bypassNode` | Insert a node on an edge; remove an intermediate node |

Further modules can be imported on their own:

| Entry | Description |
| --- | --- |
| `plgg-flow/autoLayout`, `plgg-flow/layout` | Layered layout from connections, radial layout, overlap removal |
| `plgg-flow/hierarchy` | Groups and nesting |
| `plgg-flow/topology` | Input/output indexes, strongly connected components, shortest paths |
| `plgg-flow/edits` | Copy and paste subgraphs, align, reverse |
| `plgg-flow/revisions` | Diffs, inverse patches, three-way merge |
| `plgg-flow/interchange` | Versioned JSON save and load; migration from React Flow JSON |
| `plgg-flow/storage`, `plgg-flow/imageExport` | IndexedDB storage; image export |

Coordinates, camera and projection live in [plgg-board](/packages/plgg-board/), which has no DOM dependency.

Interactive examples are in the [plgg-flow demo](https://plgg-flow.qmu.co.jp/).

## Related

- [plgg-board](/packages/plgg-board/)
- [plgg-view](/packages/plgg-view/)
