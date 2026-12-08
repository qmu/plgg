# plgg-ir-diagram

Write diagrams as text and have their references and port types checked. Declare nodes, groups, ports, and edges, and you get back checked diagram data plus a canonical IR. In plggpress Markdown, a `plgg-diagram` fence becomes an interactive diagram.

It is the third dialect of the `plgg-ir` family. It converts a readable surface syntax into S-expressions handled as [plgg-ir-syntax](/packages/plgg-ir-syntax/) trees, and resolves references and matches types through a [plgg-ir-language](/packages/plgg-ir-language/) `Dialect` (`diagramDialect`). It uses the same framework as [plgg-ir-manifest](/packages/plgg-ir-manifest/) and [plgg-ir-thesis](/packages/plgg-ir-thesis/), without depending on either.

```text
plgg-ir-syntax ── plgg-ir-language ── plgg-ir-diagram
```

```plgg-flow
node Fence at -140 -186 label "plgg-diagram fence"
node Surface at -140 -114 label "Surface syntax"
node Sexp at -140 -24 label "S-expressions"
node Check at -140 54 label "diagramDialect"
node Ir at -140 132 label "Canonical IR"
node Diag at 124 -24 label "Diagnostics (bad refs/types)"
node Dia at 124 54 label "Diagram (nodes, edges)"
node View at 124 132 label "Interactive diagram"
Fence -> Surface
Surface -> Sexp "convert"
Sexp -> Check
Check -> Diag
Check -> Dia
Check -> Ir
Dia -> View
Ir -> Sexp "read back"
```

Read the left column from the top: the surface syntax is converted to S-expressions before it is checked, and the results appear in the right column. The canonical IR at the bottom can go back into the same entry, so either form yields the same diagram.

## Install

```sh
npm install plgg plgg-ir-syntax plgg-ir-language plgg-ir-diagram
```

## Writing a diagram

```text
diagram orders {
  group shop "Shop" {
    node cart "Cart" { out submit: Order }
  }
  node api "Order API" { in receive: Order }
  edge checkout: cart.submit -> api.receive "send the order"
}
```

- `node` and `group` IDs are unique across the diagram. Without a label, the ID is shown. Groups can nest.
- `cart -> api` connects nodes. `cart.submit -> api.receive` connects an output port to an input port and checks that their type names match. References may precede declarations.
- Without `edge checkout:`, an edge ID is generated from its ends. To draw several lines between the same ends, give each an ID.

## Usage

### Compile a diagram

On success, `compileDiagram(source)` returns the diagram ID, nodes, edges, and the canonical IR. The canonical IR can be fed back into the same function.

```ts
import assert from "node:assert/strict";
import { compileDiagram } from "plgg-ir-diagram";

const result = compileDiagram(`diagram orders {
  node cart "Cart" { out submit: Order }
  node api "Order API" { in receive: Order }
  edge checkout: cart.submit -> api.receive "send the order"
}`);

assert.equal(result.__tag, "Ok");
if (result.__tag === "Ok") {
  const diagram = result.content;
  assert.equal(diagram.id, "orders");
  assert.deepEqual(diagram.edges, [
    {
      id: "checkout",
      source: "cart",
      target: "api",
      sourceHandle: "submit",
      targetHandle: "receive",
      label: "send the order",
    },
  ]);
  // re-reading the canonical IR gives the same diagram
  const again = compileDiagram(diagram.ir);
  assert.equal(again.__tag, "Ok");
  if (again.__tag === "Ok")
    assert.deepEqual(again.content, diagram);
}
```

### Mismatched connections are rejected

On failure you get an array of diagnostics; each `range` points at the offending source. The messages are currently in Japanese.

```ts
import assert from "node:assert/strict";
import { compileDiagram } from "plgg-ir-diagram";

const result = compileDiagram(`diagram d {
  node a "A" { out x: Order }
  node b "B" { in y: Invoice }
  a.x -> b.y
}`);

assert.equal(result.__tag, "Err");
if (result.__tag === "Err") {
  const [first] = result.content;
  assert.equal(first?.code, "diagram.payload");
  assert.equal(
    first?.message,
    "Order を Invoice に接続できません",
  );
  assert.equal(first?.range.start.line, 4);
}
```

## Using it in plggpress

A `plgg-diagram` fence in a plggpress page is checked at build time and rendered as an interactive diagram. You can switch between flat and 3D views. Editing in the diagram-source panel shows the last diagram that passed the checks, and clicking a diagnostic selects the error location. To publish a change, edit the Markdown and rebuild.

Browser components are loaded from subpaths such as `plgg-ir-diagram/widget`, `plgg-ir-diagram/editor`, and `plgg-ir-diagram/flow`.

## Main API

| Name | Description |
| --- | --- |
| `compileDiagram(source)` | Checks surface syntax or canonical IR and returns diagram data. |
| `Diagram` | The success type (`id`, `ir`, `nodes`, `edges`). |
| `diagramDialect` | The `Dialect` defining the diagram vocabulary. |

## Related

- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
