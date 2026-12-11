# plggstrap

A UI framework for screens made of columns laid side by side. It provides a color scheme, layout, and parts such as buttons and cards, each as a function that returns `plgg-view` `Html`. It suits screens where columns open to the right, from a list to its details, such as admin tools and documentation sites.

```plgg-flow
node Props at -180 -150 label "props (Option)"
node Part at -180 -60 label "part card/button"
node Pane at 50 -60 label "mainPane/navPane"
node Col at 50 30 label "column"
node Row at 260 30 label "row"
node Html at 260 120 label "Html<Msg>"
node Cls at 260 -60 label "pm-* classes"
node Css at 260 -150 label "theme CSS"
Props -> Part
Part -> Pane
Pane -> Col step
Col -> Row "side by side"
Row -> Html
Row -> Cls
Cls -> Css
```

Parts nest into panes, panes into columns, and columns into a `row`, and the whole is one `Html<Msg>`. Its look comes from the `pm-*` classes on the elements and the CSS that targets them.

## Install

```sh
npm install plgg plgg-view plggstrap
```

## Usage

### Composing parts

A part is a function `(props) => Html<Msg>`. Props have no optional fields; a value that may be absent is passed as an `Option`.

### `plggstrap-order.ts`

```ts
import { none, some } from "plgg";
import { type Html } from "plgg-view";
import { badge, button, card } from "plggstrap";

export type OrderMsg = "open" | "cancel";

export const orderCard = (
  id: string,
  paid: boolean,
): Html<OrderMsg> =>
  card<OrderMsg>({
    title: some(`Order ${id}`),
    body: [
      badge({
        label: paid ? "Paid" : "Unpaid",
        tone: none(),
      }),
    ],
    foot: [
      button({
        label: "Open",
        onPress: "open",
        disabled: false,
      }),
    ],
  });
```

A card has a heading, a body, and a foot for its actions. An empty `foot` is not drawn. When `disabled` is `true`, `button` attaches no click handler.

### Layout

`row` lays columns side by side, and `column` is one column. `mainPane`, `navPane` and `asidePane` are regions inside a column, rendered as `main`, `nav` and `aside`. Each takes `(parts, children)`. `parts` are style pieces; there is no options object.

```ts
import assert from "node:assert/strict";
import { renderToString } from "plgg-view";
import { column, mainPane, row } from "plggstrap";
import { orderCard } from "./plggstrap-order.ts";

const screen = row([], [
  column([], [
    mainPane([], [
      orderCard("A-001", true),
      orderCard("A-002", false),
    ]),
  ]),
]);

const html = renderToString(screen);
assert.match(html, /<main class="pm-pane">/);
assert.match(html, /Order A-001/);
assert.match(html, /Unpaid/);
```

The rendered elements carry classes such as `pm-row` and `pm-col`. Their names are exported (`rowClass`, `colClass`, and so on), so you can refer to them instead of typing the strings.

## Colors and styles

The scheme has a light and a dark variant, and colors are referenced through `var(--pm-*)` CSS variables. Adding a `dark` class at the root switches the whole screen to the dark scheme.

`kitCss(theme)` returns the stylesheet. It is `kitSystemCss`, which fixes structure, followed by `kitAppearanceCss`, which sets color, type and spacing. The look is an `Appearance` value; the default is `monochrome`. You can derive your own, for example `{ ...monochrome, radius: "6px" }`.

Small style units for color and spacing (`p`, `text`, …) come from `plggstrap/style`. The entry is separate so their names never collide with the element builders.

## Screens from declarations

With `declare` you write menus, data lists and details, actions, and search as values. Passing the declaration to `schedule` produces what a `plgg-view` program needs: the `Model`, the `Msg` union, `update`, and URL reading and writing. How the screen is drawn is not part of the declaration, so the same declaration can be drawn as a row of columns or one screen at a time.

## Main API

| Name | Description |
| --- | --- |
| `row`, `column`, `pane` | A row of columns, one column, a region inside a column |
| `mainPane`, `navPane`, `asidePane` | `main`, `nav` and `aside` regions |
| `button`, `iconButton`, `menuButton` | Buttons |
| `card`, `badge`, `tag`, `divider`, `emptyState` | Display parts |
| `alert`, `toast`, `progress`, `confirmDialog` | Feedback and confirmation |
| `textInput`, `numberInput`, `dateInput`, `checkbox`, `radioGroup`, `selectInput` | Inputs |
| `dataTable`, `descList`, `propertyList`, `pagination` | Lists and details |
| `shell`, `sidebarNav`, `breadcrumb`, `languageMenu` | Screen frame and navigation |
| `kitCss`, `kitSystemCss`, `kitAppearanceCss` | Build the stylesheet |
| `monochrome`, `soft` | Built-in appearances |
| `declare`, `schedule` | Build a screen program from a declaration |
| `menu`, `menuEntry`, `collection`, `query` | The declaration vocabulary |
| `resolveTrail`, `encodeTrail`, `decodeTrail` | The open columns and their URL |

If you only need the column logic, import from `plggstrap/columns`. It depends only on `plgg` and is much smaller.

## Limitations

The package is experimental; its API may change.

The full list of parts, rendered live, is in the [plggstrap reference](https://plggstrap.qmu.co.jp/).

## Related

- [plgg-view](/packages/plgg-view/)
- [plggpress](/packages/plggpress/)
