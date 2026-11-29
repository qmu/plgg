# plgg-view

A library for writing browser UIs in the Elm Architecture. A screen is a typed `Html<Msg>` value, and every change of state arrives at `update` as a message. The same `Html` can also be rendered to a string on the server.

```plgg-flow
node Init at -220 -200 label "init"
node Model at -220 -110 label "Model"
node View at 200 -110 label "view"
node Html at 200 0 label "Html<Msg>"
node Dom at -30 0 label "DOM (patched)"
node Str at 200 100 label "renderToString"
node Upd at -220 0 label "update"
node Cmd at -220 100 label "Cmd<Msg>"
Init -> Model
Model -> View
View -> Html
Html -> Dom "sandbox"
Html -> Str "server"
Dom -> Upd "Msg"
Upd -> Model "next state"
Upd -> Cmd
Cmd -> Upd "Msg"
```

State flows from `Model` through `view` into `Html`; screen events and `Cmd` results come back to `update` as a `Msg`. The same `Html` becomes DOM in the browser and a string on the server.

## Install

```sh
npm install plgg plgg-view
```

## Usage

A screen is three pure functions: `init` is the first state, `update` takes a message and returns the next state, and `view` builds the screen from the state. You write no code that mutates state and no code that touches the DOM.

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

When a button is pressed, the message given to `onClick` reaches `update`. The runtime compares the new `view` with the previous one and patches only what changed in the DOM, so an input keeps its focus and caret.

In the browser, pass it to `sandbox` from `plgg-view/client`:

```text
sandbox(counter)(document.getElementById("app"))
```

### Checking the output

`update` and `view` are pure, so you can check them without a browser. `renderToString` turns `Html` into an HTML string. Text and attribute values are escaped; event handlers are dropped.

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

### Embedding a child view

`mapHtml` rewraps the messages a child view produces into the parent's messages. Write the child as an independent part and receive its messages in the parent's `update`.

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
    }))(child("Left")),
    mapHtml((msg: ChildMsg): ParentMsg => ({
      from: "right",
      msg,
    }))(child("Right")),
  ],
);

assert.equal(
  renderToString(parent),
  "<div><button>Left</button><button>Right</button></div>",
);
```

## Effects

`update` never runs side effects. HTTP calls and timers are returned as data, `Cmd` and `Sub`, and the runtime performs them.

| Name | What it does |
| --- | --- |
| `cmdNone()` | Nothing |
| `cmdEffect(() => Promise<Msg>)` | Runs an async computation and delivers its message to `update` |
| `cmdBatch` | Combines several `Cmd`s |
| `interval(key, ms, toMsg)` | A subscription that sends a message at a fixed interval |
| `windowEvent(key, name, toMsg)` | Subscribes to a `window` event |
| `custom(key, start)` | A subscription you wire yourself, such as a WebSocket |

Subscriptions are identified by `key`. When the result of `subscriptions(model)` changes, the runtime starts the new keys and stops the removed ones.

## Main API

`plgg-view` has no DOM dependency, so it works on the server too. Code that touches the browser lives in `plgg-view/client`.

| Name | Entry | Description |
| --- | --- | --- |
| `Html<Msg>` | `plgg-view` | The view tree: a union of elements and text |
| `el(tag, attrs, children)` | `plgg-view` | Builds any element |
| `div`, `button`, `input`, … | `plgg-view` | Per-element builders |
| `text` | `plgg-view` | A text leaf |
| `attr`, `class_`, `href`, … | `plgg-view` | Attributes |
| `onClick`, `onInput`, `onChange`, `onSubmit` | `plgg-view` | Turn events into messages |
| `key` | `plgg-view` | A key for list items, so elements survive reordering |
| `lazy(fn, arg)` | `plgg-view` | Skips rebuilding a subtree when `arg` is the same as last time |
| `mapHtml` | `plgg-view` | Changes the message type of a view |
| `transition`, `fadeIn`, `slideIn` | `plgg-view` | Enter and exit animations |
| `renderToString` | `plgg-view` | Renders `Html` to an HTML string |
| `sandbox` | `plgg-view/client` | Starts a screen without URL handling |
| `application` | `plgg-view/client` | Starts a screen whose state includes the URL |
| `cmdNone`, `cmdEffect`, `cmdBatch` | `plgg-view/client` | Effect data |
| `subNone`, `subBatch`, `interval`, `windowEvent`, `custom` | `plgg-view/client` | Subscription data |

## URL and state

`application` makes the URL part of the state. `init` and `onUrlChange` build state from the URL, and `toUrl` builds the URL from state. The runtime intercepts clicks on same-origin links and delivers them to `update` as messages. The back button returns to the previous state, and a shared URL opens the same screen. Use `parseQuery` and `serializeQuery` from `plgg-router` for query strings.

## Limitations

- The package is experimental; its API may change.
- No JSX. Elements are built with functions.
- No hydration. On start in the browser, the screen is redrawn from `init`.
- A list built with `lazy` cannot also track reordering by key.

## Related

- [plgg](/packages/plgg/)
- [plggmatic](/packages/plggmatic/)
- [plgg-flow](/packages/plgg-flow/)
