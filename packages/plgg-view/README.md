# plgg-view

> **UNSTABLE / EXPERIMENTAL POC** - Study work. Part of the
> [plgg monorepo](../../README.md).

A **complete Elm Architecture (TEA)** built **from scratch on [plgg](../plgg/)**.
An app is pure values — an immutable `Model`, an `update: (Msg, Model) =>
[Model, Cmd<Msg>]`, a `view: (Model) => Html<Msg>`, and an optional
`subscriptions: (Model) => Sub<Msg>` — driven by a tiny runtime. State is one
value, every change flows through `update` as data (`Msg`), and the view is a
pure function of the model. `Cmd`/`Sub` are pure DATA the app returns and the
runtime alone executes, so purity holds even WITH effects. It fits plgg's ethos
exactly: pure functions, immutable data, events as values, one runtime seam. The
only runtime dependency is `plgg`.

`sandbox`/`application` run over an in-place **diff/patch renderer** and now
carry `Cmd`/`Sub` effects (D2): HTTP via plgg-fetch, timers, or a WebSocket via
a custom subscription are all pure data the runtime performs — the app never
touches them directly.

## What it is (and isn't)

| | |
|--|--|
| ✅ `Model` / `Msg` / pure `update`→`[Model, Cmd]` / `view` / `subscriptions` | ❌ effects never RUN inside `update` — it returns them as data |
| ✅ a typed `Html<Msg>` view tree (handlers produce `Msg`) | ❌ no JSX (Elm-style element builder functions instead) |
| ✅ `sandbox` + `application` (routing-aware) runtimes | ❌ no hydration (mount re-renders from `init`) |
| ✅ keyed-list reconcile (`key()`, optional FLIP reorder) | ❌ a plain `lazy(...)` list reconciles by index; use `keyedLazy(key, fn, arg)` |
| ✅ `application`'s dispatch batches into one `requestAnimationFrame` paint per frame (`render: "sync"` opts out) | |
| ✅ `lazy(fn, arg)` skips a subtree's rebuild+diff when `arg` is `===` the previous render | |
| ✅ virtual-DOM diff/patch — re-renders preserve focus/caret | |
| ✅ declarative enter/exit transitions (WAAPI, `prefers-reduced-motion`-aware) | ❌ no spring physics |
| ✅ pure SSR `renderToString(Html)` | |

## The view tree — `Html<Msg, T>`

A plgg `Box` union — pure data, never a class instance or DOM node —
parameterized by the app's `Msg` and the element's tag `T`:

| Node | Type |
|------|------|
| intrinsic element | `Box<"Element", { tag, attributes, children }>` |
| text leaf | `Box<"Text", { value: SoftStr }>` |
| the union | `Html<Msg, T>` (`T` defaults to `string`) |
| an attribute | `Attribute<Msg>` = a static `attr` **or** an event `Handler` producing `Msg` |

The **handler channel** on `Attribute<Msg>` is what makes the tree `Html<Msg>`
rather than a passive string tree. Build it with Elm-style element builder
functions:

- elements: `el(tag, attrs, children)` and helpers `div`/`button`/`input`/`ul`/
  `li`/`a`/`span`/`h1`/`p`/`form`/`main_`/… , plus `text(value)`.
- static attributes: `attr(name, value)` and helpers `class_`/`href`/`type_`/
  `value_`/`name_`.
- event handlers: `on(event, toMsg)` and helpers `onClick(msg)`,
  `onInput((value) => msg)`, `onChange(...)`, `onSubmit(msg)`.
- transitions: `transition({ enter, exit })` and presets `fadeIn(ms)`/
  `fadeOut(ms)`/`slideIn(offset, ms)` — pure `Anim` data (no `Msg`), so they drop
  into any attribute list. SSR drops them; the client renderer plays the enter
  motion on node creation and defers a node's removal until its exit motion ends,
  via the Web Animations API and honouring `prefers-reduced-motion`. The Model
  never learns animation exists — it stays outside the `update`/effect loop
  entirely (not even a `Sub`). A node
  mid-exit still occupies its child slot, so rapid list churn can collide — the
  outroing-set + keyed-FLIP fix is a follow-up.

`Html<Msg>` is a **functor over `Msg`**: `mapHtml(f)(html)` lets a parent embed a
child component's view (Elm's `Html.map`).

### `lazy` — skip a subtree the model didn't touch

```ts
import { lazy } from "plgg-view";

const column = (c: Column): Html<Msg> => div([], c.rows.map(row));
const view = (m: Model) => div([], m.columns.map((c) => lazy(column, c)));
```

`lazy(fn, arg)` defers constructing a subtree until the renderer needs it.
At the same DOM position, the renderer can skip a rebuild when the producer,
argument and message wrappers have the same identities. A change to any of
them reconciles the subtree. For a list that reorders, put the lazy node
inside a keyed element that is a direct child of the list.

### Child programs and navigation in a shared shell

When a parent owns the model, pair `mapHtml(wrap)(childView)` with
`mapCmd(wrap)(childCmd)`. Import `mapCmd` from `plgg-view/client`.
A wrapper can carry the pane ID and its generation. Nested batches keep
their order and effects start when the runtime executes the command.
When a child uses `lazy`, reuse a message wrapper while its destination is
stable. Changing a wrapper updates the live event handlers even if the
child model and renderer function stay identical.

For an independently mounted pane, pass a `ParentNavigation` to
`application({ ...program, navigation })(root)`. The shell implements
three functions.

- `current()` returns this pane's committed path and query.
- `request(url, mode)` asks the shell to push or replace a route. The
  shell can accept, redirect or decline. A link takes effect in the
  pane when the shell sends the confirmed route.
- `subscribe(changed)` registers the callback and returns its cleanup.
  Update the value read by `current()` before notifying subscribers.
  Notify affected panes on back and forward navigation too.

The mount handles ordinary same-origin links inside its root. Modified
clicks, fragment links, downloads and external targets retain native
browser behavior. A parent handling bubbled clicks must honor
`event.defaultPrevented`. Call the returned teardown when removing the
pane to release its subscriptions, pending paint and managed hosts.

### Rendering contracts for interactive panes

- Set `value_(model.choice)` on a single select. The renderer synchronizes the live selection after patching the options and updates the reset default. SSR writes the corresponding selected option. Duplicate values select the first match. Missing values follow native single-select fallback. Multiple selects retain their per-option defaults.
- `afterRender(root, previous, current)` is available on application and sandbox. The callback runs after the DOM and styles are committed. Compare the last painted model with the current one to decide when to focus, measure or scroll. Unmount cancels pending frame work.
- A stable `key` preserves row identity. Put `animateMoves()` on the list container to opt into layout measurement and FLIP animation. Explicit row enter and exit motions still run independently.
- Use the client subscription `readOnce(key, read)` for cancellable reads. Pass its signal to the transport. A removed or superseded subscription suppresses a late completion even after the same key returns. Include the read generation in the key when refreshing in place.
- Build SVGs with `svg`, `g`, `title`, `circle`, `rect` and `path`. Child creation and incremental insertions inherit the SVG namespace. HTML resumes inside `foreignObject`.
- `urlFor(use, pageBase)(input)` yields an `Option<string>` for a same-origin resource, web link or HTTPS link. Provide the same page base on the server and client. Render a text fallback for None. An application can impose narrower rules such as requiring a root-relative attachment path.

### `application`'s dispatch batches into one paint per frame

```ts
application({ init, update, view, onUrlChange /* , render: "sync" */ })(root);
```

Several `Cmd`-driven fetches resolving out of order (sequential `dispatch`
calls, not `Promise.all`'d) each still fold into `update` immediately and
synchronously, but their repaint collapses into ONE `requestAnimationFrame`
callback — `view()` and the diff/patch run once per frame, over whatever
`model` the LAST dispatch in that frame produced, not once per dispatch. Pass
`render: "sync"` to opt back into the pre-batching behaviour (paint
immediately after every dispatch, no frame scheduling) — the deterministic
choice for a spec that asserts DOM state right after a synchronous dispatch.
`sandbox` is unaffected (unchanged, synchronous-per-dispatch).

## Typed content model — `T` restricts children

The second type parameter `T` brands an element's tag *at the type level* (the
tag is already stored as data, so the brand is real — no cast). Each builder
declares **what it is** (its branded return type) and **what it accepts** (its
children parameter), so illegal structure is a compile error:

```ts
ul([], [li([], [text("a")])]);   // ✅
ul([], [div([], [])]);           // ❌ "div" is not assignable to "li"
span([], [ul([], [])]);          // ❌ ul is flow, not phrasing
input([type_("text")], []);      // ✅ void: children must be `readonly []`
```

The categories are small tag-unions, applied **selectively** (not a full HTML
content-model lattice — see *type-driven-design*, "introduce rich typing where
confusion can occur, not over every value"):

| Category | Tags | Containers that accept it |
|----------|------|----------------------------|
| `Phrasing<Msg>` | inline: `span`/`a`/`strong`/`em`/`label`/`button`/`input`/text | `span`/`strong`/`em`/`label`/`button`/`h1`/`h2`/`p` |
| `Flow<Msg>` | block ∪ phrasing (excludes `li`) | `div`/`section`/`header`/`main_`/`form`/`li`/`a` |
| `ListItem<Msg>` | `li` only | `ul` |
| `readonly []` | none (void) | `input` |

**Restriction is producer-side.** Unlike React/TSX — where each container must
remember to constrain its own `children` prop and an intrinsic `<li>` collapses
to `ReactNode` — here a value's *own type* says `Html<Msg, "li">`, so every
container that accepts `li` enforces it automatically. A custom component opts
into a strict slot by simply declaring what it is:

```ts
// declares it IS an <li>, so it drops into ul's li-only slot:
const todoItem = (t: Todo): Html<Msg, "li"> =>
  li([class_("todo")], [text(t.title)]);

ul([], todos.map(todoItem));     // ✅
```

A component left as the bare `Html<Msg>` (i.e. `Html<Msg, string>`) is **rejected
by default** from strict slots — you must positively declare the tag. That
"opt-in to strictness" is the safer default.

**Cardinality** is the second, independent axis — set by the children *shape*:

| Want | Children type |
|------|---------------|
| exactly one `B` | a single value `Html<Msg, "b">` (or `One<Msg, "b">` in array form) |
| fixed/ordered `[B, C]` | `readonly [Html<Msg, "b">, Html<Msg, "c">]` |
| one or more `B` | `NonEmpty<Msg, "b">` |
| zero (void) | `readonly []` |
| zero or more | `ReadonlyArray<Flow<Msg>>` (the default array form) |

### `el` is the escape hatch — and its honest limit

`el(tag, attrs, children)` stays permissive: any children, tag branded only as
`string`. Because the brand is *honest* (it equals the real runtime tag, and `el`
takes a dynamic tag), an `el(...)` node is `Html<Msg, string>` and therefore does
**not** fit a typed builder's child slot — there is no cast to fake a category.
The mental model is **typed islands vs. escape-hatch islands**: a raw `el` child
does not interleave into a typed parent; build the whole untyped subtree with
`el` (its parent included). Use `el` for tags the model does not cover (`<b>`,
`<img>`, tables/selects) or transparency cases (`<a>`'s content depends on its
parent — left unmodeled). Likewise `mapHtml` rebuilds nodes at the default brand,
so a mapped child is `Html<Msg, string>` and won't re-enter a strict slot.

## The runtimes (browser seam — `plgg-view/client`)

```ts
import { sandbox, application } from "plgg-view/client";

// sandbox: the purest TEA — no routing. init is [Model, Cmd].
const stop = sandbox({ init, update, view })(container); // → cleanup

// application: routing-aware (Browser.application-style)
const stop = application({ init, update, view, onUrlChange })(container);
```

- **`sandbox`** holds the live `Model` in a closure (the single justified mutable
  seam — Elm's runtime is imperative here too). A `dispatch(msg)` sets
  `[model, cmd] = update(msg, model)`, re-renders by **diffing** the new
  `Html<Msg>` against the last and patching only what changed (`makeRenderer`) —
  so a re-render is O(changes) and a focused input keeps its focus, caret, and
  IME state — then runs the returned `cmd` and re-diffs the subscriptions. Event
  listeners are wired once per node and re-pointed in place — never duplicated,
  never stale (the live handler is read on each event from a per-node registry).
- **`application`** additionally owns the URL: it reads the entry `Url` into
  `init`, intercepts same-origin in-app `<a>` clicks (preserving browser defaults
  for modifier-clicks, `target`/`download`/pass-through `rel`, cross-origin and
  non-`http(s)` links), `pushState`s, and turns navigation + `popstate` into
  `onUrlChange(url): Msg`. The app maps `Url { path, search }` to its own route
  value using plgg-router's pure `compilePattern`/`matchSegments`/`parseQuery`,
  so navigation is just data flowing through `update`. URL reflection
  (`toUrl`/`historyMode`) is a *reconciliation* of model→address-bar, deliberately
  kept OUTSIDE `Cmd` (folding raw history writes into effects would reopen the
  loop hazard).

Both are shipped on the `plgg-view/client` subpath so `window`/DOM code never
reaches the SSR-safe core entry.

## Effects — `Cmd` and `Sub` (pure data, runtime-executed)

```ts
import { cmdNone, cmdEffect, interval, subNone } from "plgg-view/client";

// update returns [nextModel, Cmd]; a pure branch pairs with cmdNone().
const update = (msg, model) =>
  msg.kind === "load"
    ? [{ ...model, loading: true },
       cmdEffect(async () => ({ kind: "loaded", data: await fetchIt() }))]
    : [model, cmdNone()];

// subscriptions(model): the sources active for this model, diffed by key.
const subscriptions = (model) =>
  model.live ? interval("poll", 1000, () => ({ kind: "tick" })) : subNone();
```

- **`Cmd<Msg>`** — `cmdNone` / `cmdBatch` / `cmdEffect(() => Promise<Msg>)`.
  `cmdEffect` is the one custom-effect seam: HTTP, timers, or D12's ephemeral-key
  minting are all a deferred computation resolving to a `Msg`. Construction runs
  nothing; the runtime invokes the thunk after paint and dispatches the result
  (dropped if it resolves after teardown). Fold a `Result` to a `Msg` inside the
  thunk so it always resolves.
- **`Sub<Msg>`** — `subNone` / `subBatch` / `interval(key, ms, toMsg)` /
  `windowEvent(key, name, e => Option<Msg>)` / `custom(key, dispatch => cleanup)`.
  Every active leaf carries a stable `key`; the runtime diffs `subscriptions`
  by key each dispatch — starting new keys, tearing down removed ones, and
  leaving survivors running untouched. `custom` is where a WebSocket/audio
  channel plugs in (its whole wiring is data the runtime invokes).

## SSR — `renderToString` (core, SSR-safe)

```ts
import { renderToString } from "plgg-view";

renderToString(view(init)); // Html<Msg> → escaped HTML string; handlers dropped
```

A pure `Html<Msg> => SoftStr` fold (text + attribute values escaped, unsafe
attribute names dropped, void elements self-closing). Event handlers are dropped
— there are no events on the server. The server renders `view(init)` for first
paint; the client runtime then takes over (the minimum re-renders from `init` on
mount — true hydration is a follow-up). plgg-server's `View` is a thin wrapper
over this.

## Two entry points

- **`plgg-view`** (core) — the `Html<Msg>`/`Attribute<Msg>` model, the builders,
  `foldHtml`, `mapHtml`, and the pure SSR `renderToString`/`escape`. No DOM —
  SSR-safe, importable anywhere.
- **`plgg-view/client`** (browser seam) — `sandbox`, `application`, `makeRenderer`
  (the diffing Html→DOM renderer), and the `Url` model. The only code that touches
  browser globals.

## Run the example

```sh
cd packages/plgg-view && npx tsx example.ts   # type-checks; the demo mounts in a browser
```

[`example.ts`](./example.ts) is a TEA counter (`Model`/`Msg`/pure `update`/`view`
over `sandbox`). A fuller client-only TEA To-Do app lives in
[`../example`](../example/).

## Conventions

- Specs import from `"plgg-view"` / `"plgg-view/client"`; internal modules use
  the `"plgg-view/…"` path alias, matching the `plgg-server` convention.
- `as` / `any` / `ts-ignore` are prohibited (see root `CLAUDE.md`); unknown
  inputs are narrowed with plgg type guards and `Option`. The runtime's mutable
  model ref and the renderer's previous-tree ref / DOM mutation are the justified
  imperative seams (confined to `sandbox`/`application`/`render`, commented).
- After editing `plgg` core, run `npm run build` in `packages/plgg` or this package
  won't see new exports (the dependency is a symlinked `file:` dist).

### Named browser interactions

Use a stable `id_` for a single target or `ref_` for a group of related
targets. `Browser.focus`, `blur`, `scrollTo`, `scrollIntoView`, and
`measure` return commands. The program executes them against its named
elements after the DOM commit. `measureAll` returns the metrics of matching
refs in document order. A missing target is a no-op for writes and returns
`undefined` for a single measurement. The synchronous `metrics` and
`metricsAll` helpers are available at browser ingress points.

`afterPaint(previous, model)` can derive a command from the last committed
model. `rootAttributes(model)` declares attributes on the mount container;
a null value removes an attribute. Both options work in `application` and
`sandbox`. `Browser.rootAttributes` applies attributes to the document
element when a program owns document-wide state.

`Browser.documentEvent`, `elementEvent`, `outsidePointer`, `escape`,
`resize`, and `visibility` declare keyed subscriptions. The runtime removes
them after their key leaves or their program unmounts. View-local event
decoders include `onCheck_`, `onFiles_`, `onPasteText_`, and `onPasteFiles_`. Use
`controlledDialog_` and `controlledPopover_` to project model state to
native top-layer controls. Decode dialog `cancel` with `onEvent` and
prevent the default when the model owns dismissal. Use `onDialogBackdrop_`
to decode native backdrop activation.

`Browser.mountById` locates a server-rendered mount container.
`Browser.readText` and `readJson` read named boot payloads.
`hydrate: true` adopts compatible server nodes; `key` preserves identity
when server and client render the same keyed siblings in a different order.
`storageAttributesScript` generates escaped inline source for applying a
stored preference before the first paint.
