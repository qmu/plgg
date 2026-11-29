# Getting started

Install plgg and write a small program that validates a value from outside. It takes about ten minutes.

```plgg-flow
node In at -220 -120 label "unknown"
node Obj at -60 -120 label "asObj"
node Prop at 160 -120 label "forOptionProp(\"port\")"
node Port at -120 0 label "asPort = asInt → refine"
node Cfg at 180 0 label "Ok<Config>"
node Err at -120 120 label "Err<InvalidError>"
node Match at 100 120 label "matchResult"
node Out at 260 120 label "string"
In -> Obj
Obj -> Prop
Prop -> Port "has port" step
Prop -> Cfg "absent→None"
Port -> Cfg "Some<Int>"
Port -> Err "out of range"
Cfg -> Match "getOr(8080)"
Err -> Match
Match -> Out
```

The figure is the `describe` program this page builds. A missing `port` still succeeds as `None`; a present one goes through `asPort`. At the end `matchResult` folds success and failure into one string.

## Requirements

- Node.js 22 or later (plgg is ESM)
- TypeScript 5 or later with `strict` on. We also recommend `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`.

## Install

```sh
npm install plgg
```

plgg has no dependencies. It runs in browsers, Node.js and Cloudflare Workers.

## A first program

Validate a value read from a config file and take the port number from it. If the value is missing, use a default; if it is invalid, print why.

```ts
import assert from "node:assert/strict";
import { asInt, asObj, cast, forOptionProp, getOr, matchResult, pipe,
  refine, chainResult, type Int, type InvalidError, type Obj,
  type Option, type Result } from "plgg";

type Config = Obj<{ port: Option<Int> }>;

const asPort = (v: unknown) =>
  pipe(
    asInt(v),
    chainResult(
      refine(
        (n: Int) =>
          n > 0 && n < 65536,
        "port must be between 1 and 65535",
      ),
    ),
  );

const asConfig = (
  v: unknown,
): Result<Config, InvalidError> =>
  cast(v, asObj, forOptionProp("port", asPort));

const describe = (v: unknown): string =>
  pipe(
    asConfig(v),
    matchResult(
      (e: InvalidError): string =>
        "invalid config: " + e.content.message,
      (c: Config): string =>
        "listening on " +
        pipe(c.port, getOr(8080)),
    ),
  );

assert.equal(describe({}), "listening on 8080");
assert.match(
  describe({ port: 70000 }),
  /invalid config/,
);
```

The functions used here:

| Function | What it does |
| --- | --- |
| `asInt` | Validates `unknown` as an integer and returns `Result<Int, InvalidError>` |
| `refine` | Fails a value that does not meet a condition |
| `chainResult` | Runs the next step only if the previous one succeeded |
| `asObj`, `forOptionProp` | Validates an object, and turns an optional property into an `Option` |
| `cast` | Applies validation functions in order |
| `matchResult` | Handles both success and failure, producing one value |
| `getOr` | Uses a default when the `Option` is empty |

Every function takes its configuration first and its data last, so it fits in a `pipe`.

## TypeScript settings

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "target": "ES2023"
  }
}
```

With `noUncheckedIndexedAccess`, every array read shows the possibility of `undefined` in its type. In plgg you turn that value into an `Option` with `fromNullable` before using it.

## Compared with other libraries

| | plgg | Zod / Valibot | fp-ts | Effect |
| --- | --- | --- | --- | --- |
| Input validation | Compose caster functions | Declare a schema | A separate package such as io-ts | Schema |
| Failure | `Result` | An exception, or the `safeParse` result | `Either` | The effect's error channel |
| Absence | `Option` | `undefined` | `Option` | `Option` |
| Execution | Plain functions and `Promise` | Plain functions | Functions and `Task` | Its own runtime |
| Scope | Core up to HTTP, SQL and UI | Validation only | Functional core | Core plus a full runtime |

If all you need is validation, Zod or Valibot is simpler. plgg suits code that wants to carry validated values as `Result` through the server, the database and the UI, with the same types and functions everywhere.

## Next

- [Types first](/concepts/types/)
- [Option and Result](/concepts/option-result/)
- [pipe, cast and proc](/concepts/composition/)
