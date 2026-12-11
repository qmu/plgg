# plgg-ir-language

A framework for building small, statically checked languages (dialects). It provides semantic types, operators, scopes, two-phase analysis, shorthand expansion, and normalization. Use it when you need an IR with its own closed vocabulary.

It is the middle layer of the `plgg-ir` family. It takes the S-expression trees produced by [plgg-ir-syntax](/packages/plgg-ir-syntax/) and checks types and scopes over them, but it defines no concrete vocabulary. `entity` and `view` come from [plgg-ir-manifest](/packages/plgg-ir-manifest/), `主張` (assertion) and `フレーム` (frame) from [plgg-ir-thesis](/packages/plgg-ir-thesis/), and `node` and `edge` from [plgg-ir-diagram](/packages/plgg-ir-diagram/); each is a `Dialect` of this package.

```text
plgg-ir-syntax ── plgg-ir-language ─┬─ plgg-ir-manifest
                                    ├─ plgg-ir-thesis
                                    └─ plgg-ir-diagram
```

> Experimental. The API may change.

```plgg-flow
node Trees at -190 -150 label "S-expression trees"
node Expand at 100 -150 label "Expand shorthand"
node Dialect at -190 -50 label "Dialect (vocabulary)"
node Declare at 100 -50 label "declare (pass 1)"
node Scope at 100 50 label "Root scope"
node Analyze at -190 50 label "analyze (pass 2)"
node Norm at 40 160 label "Normalize"
node Diag at -190 160 label "SemDiagnostic"
node Out at 216 160 label "Canonical IR"
Trees -> Expand
Expand -> Declare
Dialect -> Declare "FormDef"
Dialect -> Analyze "operators"
Declare -> Scope "bindings"
Scope -> Analyze
Analyze -> Norm
Norm -> Out
Analyze -> Diag "type errors"
```

The path from the trees down through declare, analyze and normalize is what this package does. Only the Dialect on the left changes per dialect; the two-phase analysis and normalization are shared by every dialect.

## Install

```sh
npm install plgg plgg-ir-syntax plgg-ir-language
```

## Usage

### Define a small dialect

The dialect below has two forms. `(def name type)` declares a typed name, and `(check expr)` checks that an expression is boolean. The only operator is `>=`.

Form analysis runs in two phases. `declare` (pass 1) adds bindings to the root scope; `analyze` (pass 2) checks with the complete scope. That is why a name can be referenced before its declaration.

### `plgg-ir-language-toy.ts`

```ts
import { err, ok, some } from "plgg";
import { isSymbolExp, type ListExp } from "plgg-ir-syntax";
import { binding, booleanType, compileSource, declaresNothing,
  defineOperator, fixedSignature, formatSemType, integerType,
  isAssignable, nominalType, semError, typedExprType, type FormDef,
  type Language } from "plgg-ir-language";

export type ToyNode = Readonly<{
  form: string;
}>;

const symbolNames = (form: ListExp) =>
  form.content.items
    .filter(isSymbolExp)
    .map((s) => s.content);

const defForm: FormDef<ToyNode> = {
  name: "def",
  declare: (form) => {
    const [, name, type] = symbolNames(form);
    return name && type
      ? ok([
          binding(
            "value",
            name.name,
            some(
              type.name === "integer"
                ? integerType
                : nominalType(type.name),
            ),
            name.range,
          ),
        ])
      : err([
          semError(
            "toy.bad-def",
            "needs (def <name> <type>)",
            form.content.range,
          ),
        ]);
  },
  analyze: () => ok({ form: "def" }),
};

const checkForm: FormDef<ToyNode> = {
  name: "check",
  declare: declaresNothing,
  analyze: (form, ctx) => {
    const exp = form.content.items[1];
    if (exp === undefined)
      return err([
        semError(
          "toy.bad-check",
          "needs an expression",
          form.content.range,
        ),
      ]);
    const checked = ctx.checkExpr(exp, ctx.scope);
    if (checked.__tag === "Err") return checked;
    const type = typedExprType(checked.content);
    return isAssignable(booleanType)(type)
      ? ok({ form: "check" })
      : err([
          semError(
            "toy.not-boolean",
            `expected boolean but found ${formatSemType(type)}`,
            form.content.range,
          ),
        ]);
  },
};

export const toyLanguage: Language<ToyNode> = {
  forms: [defForm, checkForm],
  operators: [
    defineOperator(
      ">=",
      fixedSignature(
        [integerType, integerType],
        booleanType,
      ),
    ),
  ],
  expanders: [],
  normalizers: [],
};

export const compileToy =
  compileSource(toyLanguage);
```

### Check through the pipeline

`compileSource(language)` runs `parse → expand → analyze → normalize → canonical print`. Diagnostics from every stage come back in one list.

```ts
import assert from "node:assert/strict";
import { compileToy } from "./plgg-ir-language-toy.ts";

// check may refer to a def that comes later
const good = compileToy(
  "(check (>= age 18)) (def age integer)",
);
assert.equal(good.__tag, "Ok");
if (good.__tag === "Ok") {
  assert.equal(good.content.nodes.length, 2);
  assert.equal(
    good.content.canonical,
    "(check\n  (>= age 18))\n\n(def age integer)",
  );
}

// the nominal type user-id is not assignable to integer
const bad = compileToy(
  "(def owner user-id) (check (>= owner 1))",
);
assert.equal(bad.__tag, "Err");
if (bad.__tag === "Err") {
  assert.deepEqual(
    bad.content.map((d) => d.code),
    ["language.type-mismatch"],
  );
  assert.equal(
    bad.content[0]?.message,
    "operand 1: expected integer but found user-id",
  );
}
```

A nominal type such as `user-id` is distinct from other types even when stored the same way. `fixedSignature` checks the operator's typing rule and puts the expected and actual types in the diagnostic.

## Main API

| Name | Description |
| --- | --- |
| `compileSource(language)(source)` | The entry point: parse, expand, analyze, normalize, and print canonically. |
| `Dialect<N>` / `Language<N>` | Registries of forms, operators, expanders, and normalizers. |
| `compose(...dialects)` | Composes dialects; a name registered twice is an error. |
| `mapDialect(f)` | Lifts a dialect's node type to a composition's wider node type. |
| `FormDef<N>` / `declaresNothing` | A form definition (`declare` and `analyze`). |
| `defineOperator` / `fixedSignature` | Operators and the fixed-signature typing rule. |
| `SemType` / `nominalType` / `paramType` / `integerType` etc. | Semantic types. `isAssignable` widens only `integer` → `decimal`. |
| `binding` / `lookup` / `lookupValue` / `mergeBindings` | Kinded bindings and scopes. |
| `checkExprOf(language)` | Type-checks literals, references, and operator applications. |
| `analyzeSexps` / `expandSexps` / `normalizeSexps` / `canonicalText` | The individual pipeline stages. |
| `SemDiagnostic` / `semError` / `semMismatch` / `fromSyntaxDiagnostic` | The semantic diagnostic type and builders. |

## Related

- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plgg-ir-diagram](/packages/plgg-ir-diagram/)
