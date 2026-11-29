# plgg-ir-manifest

The Domain Manifest dialect. It statically checks a typed, Lisp-style manifest written by an LLM agent (entities, fields, relations, aggregates, views, actions, derived values) and returns a deterministic canonical IR. Consumers such as `plggmatic` interpret that canonical form.

It reads source with [plgg-ir-syntax](/packages/plgg-ir-syntax/) and checks types and scopes with the [plgg-ir-language](/packages/plgg-ir-language/) framework. What this package adds is the domain vocabulary and its verification rules. On the same framework sit [plgg-ir-thesis](/packages/plgg-ir-thesis/) for argumentation and [plgg-ir-diagram](/packages/plgg-ir-diagram/) for diagrams.

```text
plgg-ir-syntax ── plgg-ir-language ── plgg-ir-manifest
```

> Experimental. The API may change.

```plgg-flow
node Src at -180 -130 label "Manifest source"
node Parse at 40 -130 label "plgg-ir-syntax"
node Check at -180 -30 label "Vocabulary + rules"
node Diag at -200 70 label "Diagnostics"
node Module at 60 -30 label "module (resolved)"
node Canon at 60 70 label "canonical (sorted)"
node Use at 230 170 label "plggmatic etc."
Src -> Parse
Parse -> Check step
Check -> Diag "Err"
Check -> Module "Ok"
Check -> Canon "Ok"
Module -> Use
Canon -> Use
```

This is what one call to `compileManifest` does. On success the two values on the right come back together; on failure only the diagnostics below come back.

## Install

```sh
npm install plgg plgg-ir-syntax plgg-ir-language plgg-ir-manifest
```

## Usage

### Compile a manifest

The root is `(plgg-ir 1 (module ...))`. `compileManifest` returns `Result<{ module, canonical }, ReadonlyArray<SemDiagnostic>>`: `module` is the resolved model, `canonical` the canonical text. The canonical form sorts entities and fields, so equivalent sources produce identical text.

```ts
import assert from "node:assert/strict";
import { compileManifest } from "plgg-ir-manifest";

const result = compileManifest(`
(plgg-ir 1
  (module shop
    (entity order
      (field total (type (money JPY)))
      (field count (type integer)))))`);

assert.equal(result.__tag, "Ok");
if (result.__tag === "Ok") {
  assert.equal(result.content.module.name, "shop");
  assert.equal(
    result.content.canonical,
    [
      "(plgg-ir 1",
      "  (module shop",
      "    (entity order",
      "      (field count",
      "        (type integer))",
      "      (field total",
      "        (type",
      "          (money JPY))))))",
    ].join("\n"),
  );
}
```

### Type errors come back as diagnostics

Field types keep their domain meaning rather than their storage. `(money JPY)` and `(money USD)` are different types, and neither can be passed to `>=`. Each diagnostic carries the expected and actual types.

```ts
import assert from "node:assert/strict";
import { compileManifest } from "plgg-ir-manifest";

const result = compileManifest(`
(plgg-ir 1
  (module shop
    (entity order
      (field total (type (money JPY)))
      (field fee (type (money USD)))
      (invariant (>= total fee)))))`);

assert.equal(result.__tag, "Err");
if (result.__tag === "Err") {
  assert.deepEqual(
    result.content.map((d) => d.message),
    [
      "operand 1: expected decimal but found (money JPY)",
      "operand 2: expected decimal but found (money USD)",
    ],
  );
}
```

### Plan derived-value updates

Fields declared with `derive` form a dependency graph; a cycle is a compile error. `updatePlanFor` returns the derived fields to recompute when a field changes, dependencies first.

```ts
import assert from "node:assert/strict";
import { compileManifest, updatePlanFor } from "plgg-ir-manifest";

const result = compileManifest(`
(plgg-ir 1
  (module shop
    (entity order
      (field tax-rate (type percentage))
      (field total (type (money JPY))
        (derive (sum (children items subtotal))))
      (field tax (type (money JPY))
        (derive (* total tax-rate)))
      (relation items
        (target order-item)
        (cardinality many)
        (inverse order)))
    (entity order-item
      (field subtotal (type (money JPY)))
      (relation order
        (target order)
        (cardinality one)
        (inverse items)))
    (aggregate order-aggregate
      (root order)
      (members order-item)
      (consistency immediate))))`);

assert.equal(result.__tag, "Ok");
if (result.__tag === "Ok") {
  assert.deepEqual(
    updatePlanFor(result.content.module, {
      entity: "order-item",
      field: "subtotal",
    }),
    [
      { entity: "order", field: "total" },
      { entity: "order", field: "tax" },
    ],
  );
}
```

## What is checked statically

- Version: the root must be `(plgg-ir 1 ...)`.
- Vocabulary: unknown clauses and validation rules are compile errors, never ignored.
- Names: duplicate entities, fields, and relations are reported with the first declaration's location.
- Types: `customer-id` vs `organization-id` and `(money JPY)` vs `(money USD)` are distinct. Operators are the closed set `and or not = >= <= > < before + *`.
- Relations and aggregates: targets must exist, `inverse` must match, and aggregate members must relate to their root.
- Views and actions: layout paths must stay within the loaded set and the aggregate boundary, and an action with effects must have `(authorize ...)`. No policy means denied.

## Main API

| Name | Description |
| --- | --- |
| `compileManifest(source)` | Checks a manifest and returns `{ module, canonical }`. |
| `manifestLanguage` | The manifest `Language`, usable with `compileSource`. |
| `manifestDialect` | The composable dialect; combine it with a consumer's dialect via `compose` and `mapDialect`. |
| `derivedUpdateOrder(module)` | Topological order of all derived fields. |
| `updatePlanFor(module, ref)` | The recomputations a change triggers, in order. |
| `Module` / `Entity` / `Field` / `Relation` / `Aggregate` | Resolved model types. |
| `View` / `Action` / `Policy` / `Projection` | Web-system vocabulary model types. |
| `entityOf` / `viewOf` / `policyOf` / `projectionOf` | Look up by name in a module. |

## Related

- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plggmatic](/packages/plggmatic/)
