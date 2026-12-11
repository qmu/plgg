# plggstrap

> **UNSTABLE** - Experimental study work. Part of the [plgg monorepo](../../README.md).

A **column-oriented UI design framework** on the plgg family: a typed light/dark
**color scheme** (roles resolved through `var(--pm-*)` custom properties, so one
`dark` class reschemes the whole tree), **layout combinators** (`row` / `column`
/ `pane`) composed like element builders take `(parts, children)`, and
**fundamental components** as pure `(props) => Html<Msg>`. Styling is data —
atoms composed through [plgg-view](../plgg-view/)'s `style_`, gathered by
`collectCss`. No layout config object and no runtime to boot.

The vocabulary is one word per concept: **Column**, **Pane**, **Alignment**,
**Token**, **Scheme**. The design system is emergent — seeded minimal, one
recorded rule per component.

This is the UI design framework, canonical in this monorepo (decision D13). See
the reference app in [`packages/plggstrap-example/`](../plggstrap-example/).

**Disambiguation — "plggstrap" has two historical meanings.** (a) A retired
2026-06/07 *app-framework facade*, absorbed into
[`plggpress/src/framework/`](../plggpress/src/framework/) in `31fdee9`; archived
tickets and their "rewire map" tables describe *that* plggstrap — do not apply
them to this package. (b) *This* package — the UI design framework — re-imported
at `6d7a832` and canonical here (D13). This note is the single source of the
distinction; other sites link here rather than repeating it.

## The declarative scheduler (framework half)

plggstrap is not only the design system — its essence is **declarative
definition of menus, data lists/details, actions, search, and flows, from which
a UI program is automatically _scheduled_** (D1). You write a **declaration** as
data; `schedule(...)` derives the whole plgg-view program except the view — the
`Model`, the `Msg` union, a pure `update`, and a total URL codec — plus a typed
`Scene` a renderer draws. The vocabulary is **mode-agnostic** (D10): no
declaration or derived type names a column, pane, drawer, or screen. Renderers
(tickets 10/11) project the derived level stack into a display.

```ts
import {
  schedule, declare, menu, menuEntry,
  collection, sync, query, makeRow,
} from "plggstrap";
import { application } from "plgg-view/client";

// a declaration — pure data, performs nothing
const app = declare({
  title: "Field Notes",
  menu: menu([menuEntry("Sections", "sections")]),
  collections: [
    collection<Section>({
      id: "sections",
      title: "Sections",
      toRow: (s) => makeRow(s.id, s.label),
      source: sync(() => sections),
      child: "notes",
      query: query("Filter"),
    }),
    collection<Note>({
      id: "notes",
      title: "Notes",
      toRow: (n) => makeRow(n.id, n.title, [/*…*/]),
      source: sync((path) => notesFor(path[0])),
    }),
  ],
});

// schedule derives init/update/onUrlChange/toUrl/scene;
// a renderer supplies the missing `view`
const s = schedule(app);
application({
  ...s,
  view: (m) => render(s.scene(m)),
})(document.getElementById("root")!);
```

### Two modes, one declaration (D10)

The scheduled `Scene` is **mode-agnostic**: the multi-column renderer draws it
as panes expanding rightward, the single-column renderer as one operation per
screen, and `renderMode(mode)(scene)` dispatches between them. A consumer holds
the `Mode` *beside* the scheduled model (never in it), and a flip mid-flow is
loss-free by construction — same flow position, selection, query, confirmation,
and URL:

```ts
import {
  schedule, renderMode, toggleMode,
  type Mode,
} from "plggstrap";

const scheduled = schedule(app);

// the consumer's model = scheduled model + a Mode
type Model = { scheduled: ScheduledModel; mode: Mode };

const view = (model: Model) =>
  renderMode(model.mode)(
    scheduled.scene(model.scheduled),
  );
// a "toggle mode" button dispatches toggleMode(model.mode)
```

The vocabulary — **Resource/Collection** (sync or async through one shape),
**Menu**, **Row** (the list/detail projection), **Action** (create/update/delete
with confirmation-as-data), **Query**, and the **Flow** graph (menu roots +
each collection's `child`) — is a set of closed unions consumed with exhaustive
`match`, so adding a variant is a compile error at every interpreter. Effects
are `Cmd` data: an `async` source read and an `Action`'s verb are _returned_ by
`update`, never run by it. See the runnable proof-of-value — the reference app
is itself a declaration scheduled and drawn by the multi-column renderer —
in [`packages/plggstrap-example/`](../plggstrap-example/) (`src/declaration.ts` +
`src/app.ts`; the form components have their own showcase in `src/forms/`), and
the design record at
[`.workaholic/specs/20260704-plggmatic-scheduler-design.md`](../../.workaholic/specs/20260704-plggmatic-scheduler-design.md).

## The standard screen: what "build it with plggstrap" gives you

`shell(props)` draws it and `kitCss(theme)` is its whole stylesheet: a sidebar
pinned on the left (the product's name, sections as groups that open where
the reader is, a control that folds it, the appearance toggle at its foot)
and beside it the open pages sharing the width. One page fills the room; a
followed link opens its target to the right and the two stand side by side;
past what the window holds the strip scrolls and the carousel steps it.

```ts
style.textContent = kitCss(defaultTheme);
// view:
shell({ brand, home, atHome, nav, folded, fold, foot, pages });
```

**System and appearance are two things.** `systemCss` fixes structure and
behaviour — the frame, what a column is, how pages share the width, which
states exist — and contains no colour, font, border, radius, padding or
duration. An `Appearance` is a value that answers all of those, and
`appearanceCss` turns it into rules. `kitCss(theme, appearance)` is the two
in order; `kitSystemCss` and `kitAppearanceCss` are the halves, so a product
can swap its appearance at run time and nothing moves.

`monochrome` is the default appearance — one ink, square, inversion as the
only emphasis — and only a default: `soft` ships beside it to keep that
honest, and a product is expected to write its own
(`{ ...monochrome, radius: "6px", rule: "border" }`).

Settings read down a column use the **property list** (`propertyList`,
`propertyRow`, with `choice`, `entry` and `toggle` as the one control a row
holds).

`packages/plggstrap-example` opens on the **catalog** (`index.html`): the
design system's pages and live examples, shown in this screen.

## The workspace: a pinned panel, a menu, a strip walked by a trail

What corpd, another product and this package's own reference each wrote by hand
is one capability here. A product supplies its records and what each column
offers; the rest is the framework's.

- **Trail** (`Navigate`): `resolveTrail(resolver)(trail)` walks the steps
  through the product's resolver and stops at the first step a column does
  not offer, so a stale address folds to the deepest state it still names.
  `foldTrail`, `stepFrom` and `restep` are the only ways a trail changes. The
  address is `?x=<step>.<step>.…` (`decodeTrail`, `encodeTrail`,
  `trailQuery`), spelled as corpd spells it; a step's meaning stays the
  product's (`StepCodec`).
- **Geometry** (`Layout`): `stripGeometry(stripMetrics)(viewport, scroll,
  menu)` gives the menu, column, pinned-panel and seam widths; `stripStyle`
  writes them as custom properties (`stripVar`).
- **Frame**: `workspace` / `pinnedPanel` / `browser` / `menuColumn` /
  `widthColumn("fit" | "wide" | "read")`, laid out by
  `workspaceCss(theme)(workspaceOptions)` — the menu folds to a rail under
  `menuCompactAttr`, and below `sm` the strip snaps one column per swipe.
- **Reveal**: `revealTarget` decides where a column comes to rest;
  `revealColumn(strip, column, options)` glides there and yields to the
  reader's first touch, wheel or key.
- **Sidebar**: `sidebarNav` with `sidebarNavCss` — ruled rows in titled
  groups, the current row inverted, optional numbering and toggle groups.
- **Preference**: `readPreference` / `savePreference` remember a yes/no (the
  rail) and read as "no" when storage refuses.

`packages/plggstrap-example` demo 4 (`demo4.html`) runs all of it together.

- **Shared strip** (`shareCss`, `shareClass`, `spanTwoClass`): the open
  document columns divide the room right of whatever is pinned
  (`shareInsetVar`), up to what the window holds — one column from the start,
  two from 960px, three from 1760px. One column fills the room; a column past
  the capacity does not squeeze the others, the strip scrolls. A `span-2`
  column takes two columns' worth.
- **Carousel** (`carouselInitScript`, `carouselCss`): two controls at the
  strip's edges that step it a column at a time, each shown only while there
  is something its way.

A product that already draws its own columns takes the logic alone from
`plggstrap/columns` — the trail and its address, the geometry, the reveal,
the preference and the shared strip's hook names (`shareClass`,
`spanTwoClass`, `shareInsetVar`), reaching only `plgg`.

## Importing only what you use

plggstrap ships one ES module per source file (`dist/<area>/<kind>/<name>.js`),
and the in-house bundler keeps every file an import reaches, so what an import
costs is exactly the files it leads to. Pick the narrowest entry:

| Import | Reaches |
| --- | --- |
| `plggstrap/component/button` (any `Component/usecase` module; also `plggstrap/form/*`, `plggstrap/layout/*`) | that module and the tokens it uses |
| `plggstrap/component`, `/form`, `/layout`, `/navigate`, `/shell`, `/render`, `/catalog` | that whole area |
| `plggstrap/columns`, `plggstrap/hooks`, `plggstrap/style` | the strip logic, the hook names, the theme surface |
| `plggstrap` | everything, including Flow and its `plgg-ir-*` dependencies |

Measured with an app that bundles the published dist (plgg + plgg-view alone
are 197 KiB raw, 25 KiB gzip): `plggstrap/component/button` 251 KiB (35 KiB gzip),
`plggstrap/component` 315 KiB (45 KiB gzip), the root 933 KiB (147 KiB gzip).

Flow (the DSL, its reader and interpreter) is `plggstrap/flow` and the
Catalog is `plggstrap/catalog`; neither is on the root, so the root does not
reach `plgg-ir-*`.

The kit sheet can be narrowed the same way. `kitCss(theme, appearance, parts)`
(also `kitSystemCss`, `kitAppearanceCss`, `systemCss`, `appearanceCss`) keeps
the rules of the listed `KitPart`s — `"button"`, `"form"`, `"dialog"`,
`"switch"`, `"property"`, `"toast"`, each basic part (`"badge"`, `"table"`,
`"tabs"`, …) and the kit extras (`"themeToggle"`, `"hero"`, …) — and always the
rules no part owns (shell, nav, document). Without `parts` it is the whole kit,
rule for rule. Built for button, form, dialog, switch, property, toast and the
theme toggle, the sheet is 43 KiB (8 KiB gzip) instead of 74 KiB (13 KiB gzip).

Inside the package two rules keep this true, and `src/layers.spec.ts` holds
them: a module imports the file that defines a name, never a barrel; and a
value import goes only to a lower area (Meta → Style → Layout →
Component/Navigate → Joining/Form/Appearance → System → Shell; Declare →
Schedule → Flow/Render → Catalog).

## Palette override & scheme persistence

The color system is a closed role×variant matrix with a **monochrome default**.
Two consumer seams:

- **Override** — `defaultPalette` is the shipped monochrome palette; an app
  validates its own brand colors with `asPalette` (`unknown` → `Result`, a
  missing scheme/token/bad-hex is an `Err` naming the path) and emits the CSS
  with `schemeCssOf`. `contrastRatio` runs the same WCAG math the phase-1 gate
  uses so an override can be audited. Atoms and `var(--pm-*)` are untouched.
- **Persistence** — the contract is framework-owned: one storage key
  `appearanceStorageKey` = **`vp-appearance`** (preserved per D16), one
  mechanism **`html.dark`**, a no-FOUC `appearanceInitScript` +
  `injectAppearanceScript`, a pure `decideScheme`, and an `applyScheme` effect
  helper. Every consumer schemes identically — no per-app key drift.
