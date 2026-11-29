# plgg-ir-syntax

The S-expression syntax library at the bottom of the `plgg-ir` family. It parses source text into position-aware syntax trees and prints trees back as canonical text. It assigns no meaning to words like `entity` or `policy`; the layers above do that.

The `plgg-ir` family is a set of packages for statically checking the Lisp-style intermediate representations that LLM agents generate. The layers relate like this:

```text
plgg ── plgg-parser ── plgg-ir-syntax ── plgg-ir-language ─┬─ plgg-ir-manifest
                                                          ├─ plgg-ir-thesis ── plgg-ir-thesis-proof
                                                          └─ plgg-ir-diagram
```

This package handles syntax only. Types, scopes, and vocabulary checks belong to [plgg-ir-language](/packages/plgg-ir-language/); the concrete languages (dialects) live in the manifest, thesis, and diagram packages.

> Experimental. The API may change.

```plgg-flow
node Src at -180 -180 label "Source text"
node Parse at -180 -90 label "parseSexps"
node Err at 50 -90 label "Error with position"
node Trees at -180 0 label "Trees with positions"
node Print at 30 0 label "printSexps"
node Canon at 214 0 label "Canonical text"
node Lang at -180 90 label "plgg-ir-language"
Src -> Parse
Parse -> Err "Err"
Parse -> Trees "Ok"
Trees -> Print
Print -> Canon
Trees -> Lang "meaning"
```

It shows the part that handles syntax only. The upper layer at the lower left gives the trees meaning; this package only reads text and prints it back in canonical form.

## Install

```sh
npm install plgg plgg-ir-syntax
```

## Usage

### Parse and print canonically

`parseSexps` returns a `Result` holding an array of trees on success. `printSexps` prints them with a fixed layout: a list of only atoms stays on one line; otherwise the leading atoms stay on the head line and each remaining element gets its own indented line.

```ts
import assert from "node:assert/strict";
import { parseSexps, printSexps } from "plgg-ir-syntax";

const parsed = parseSexps(
  '(field name (type string) (validate (required) (length-between 1 200)))',
);

assert.equal(parsed.__tag, "Ok");
if (parsed.__tag === "Ok") {
  assert.equal(
    printSexps(parsed.content),
    [
      "(field name",
      "  (type string)",
      "  (validate",
      "    (required)",
      "    (length-between 1 200)))",
    ].join("\n"),
  );
}
```

### Errors come back as diagnostics

Nothing throws. You get an array of diagnostics, each with a stable code, a severity, a message, and a range. Diagnostics accumulate over the whole source, so one run reports every error.

```ts
import assert from "node:assert/strict";
import { parseSexps } from "plgg-ir-syntax";

const result = parseSexps('(a "b)');

assert.equal(result.__tag, "Err");
if (result.__tag === "Err") {
  assert.deepEqual(
    result.content.map((d) => d.code),
    [
      "syntax.unterminated-string",
      "syntax.unterminated-list",
    ],
  );
  // lines and columns are 1-based
  assert.equal(
    result.content[0]?.range.start.column,
    4,
  );
}
```

### Compare trees ignoring ranges

Every node carries a `SourceRange`. `sexpsEqual` compares structure only. Re-parsing printed output gives the same tree.

```ts
import assert from "node:assert/strict";
import { parseSexps, printSexps, sexpsEqual } from "plgg-ir-syntax";

const once = parseSexps("(a  b\n  (c 1))");
assert.equal(once.__tag, "Ok");
if (once.__tag === "Ok") {
  const again = parseSexps(
    printSexps(once.content),
  );
  assert.equal(again.__tag, "Ok");
  if (again.__tag === "Ok") {
    assert.ok(
      sexpsEqual(once.content)(again.content),
    );
  }
}
```

## Grammar

The vocabulary is closed, so LLM drift becomes a syntax error instead of passing through silently.

- Symbols: ASCII letters, digits, and `-+*/<>=!?._` (`length-between`, `>=`, `task.project.client`)
- Numbers: `-?digits(.digits)?([eE][+-]?digits)?`; must be finite.
- Booleans: `true` / `false`
- Strings: double-quoted, with only the escapes `\"` `\\` `\n` `\t` `\r`.
- `;` starts a line comment.
- Any other character is `syntax.unexpected-character`.

## Main API

| Name | Description |
| --- | --- |
| `parseSexps(source)` | Parses source into `Result<ReadonlyArray<Sexp>, ReadonlyArray<SyntaxDiagnostic>>`. |
| `printSexp` / `printSexps` | Prints trees as canonical text. |
| `tokenize(source)` | The lexer: tokens plus lexical diagnostics. |
| `Sexp` | Union of `SymbolExp` / `StrExp` / `NumExp` / `BoolExp` / `ListExp`. |
| `symbolExp` / `strExp` / `numExp` / `boolExp` / `listExp` | Node constructors. |
| `isSymbolExp` / `isListExp` etc. | Node kind guards. |
| `sexpEquals` / `sexpsEqual` | Compare trees ignoring ranges. |
| `sexpRange` | Gets a node's `SourceRange`. |
| `sourcePos` / `sourceRange` | Build a position and a half-open range. |
| `SyntaxDiagnostic` / `syntaxError` | The syntax diagnostic type and constructor. |

## Related

- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plgg-ir-diagram](/packages/plgg-ir-diagram/)
