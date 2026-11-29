# User interfaces

| Package | Role |
| --- | --- |
| `plgg-view` | Browser UIs in the Elm Architecture: a typed `Html<Msg>`, the runtimes, and server-side rendering (`renderToString`). |
| `plggmatic` | A UI framework for screens built as columns side by side: color schemes, layout and basic components as functions returning `Html`. |
| `plgg-flow` | Shows and edits directed graphs with 3D coordinates as `plgg-view` SVG. |

```sh
npm install plgg plgg-view
```

## The Elm Architecture

A screen is three pure functions.

| Name | Type | Role |
| --- | --- | --- |
| `init` | `[Model, Cmd<Msg>]` | The first state |
| `update` | `(msg, model) => [Model, Cmd<Msg>]` | Returns the next state for a message |
| `view` | `(model) => Html<Msg>` | Builds the screen from the state |

You write no code that mutates state and none that touches the DOM. When the button is pressed, the message given to `onClick` reaches `update`, and the runtime redraws with the new `view`.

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

In the browser, show it with `sandbox(counter)(document.getElementById("app"))`.

## Checking the output

`view` and `update` are pure, so you can check them without a browser. `renderToString` also does server-side rendering.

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

## URLs and state

`application` from `plgg-view/client` makes the URL part of the state. `init` and `onUrlChange` build state from the URL; `toUrl` builds the URL from state. The back button returns to the previous state, and a shared URL opens the same screen. Query strings are handled with `parseQuery` and `serializeQuery` from `plgg-router`.

## plggmatic

plggmatic builds a screen as a row of vertical columns (panes). Columns are added to the right and you scroll sideways between them. Every component is a function returning `Html`, and light and dark color schemes are switched through types.

The components and how to use them are in the [plggmatic reference](https://plggmatic.qmu.co.jp/).

## plgg-flow

Draws nodes and edges with 3D coordinates as `plgg-view` SVG. You can add, move and delete nodes, connect ports, pan, zoom and rotate, undo and redo, and export to images or CSV. Pass nodes and edges to `createFlow` and put the `Html` from `flowView` on the screen. The coordinate and projection math lives in the DOM-free `plgg-board`.

A working example is in the [plgg-flow demo](https://plgg-flow.qmu.co.jp/).

## Next

- [Documents and sites](/packages/docs/)
