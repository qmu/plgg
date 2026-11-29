# pipe, cast and proc

plgg has four ways to join functions.

| Function | Takes | Failure on the way | Async |
| --- | --- | --- | --- |
| `pipe(x, f, g, …)` | A value and functions | Not handled (passed along) | Not handled |
| `flow(f, g, …)` | Functions only | Not handled | Not handled |
| `cast(x, f, g, …)` | A value and functions returning `Result` | Stops at the first failure | Not handled |
| `proc(x, f, g, …)` | A value and functions returning a value, a `Result` or a `Promise` | Stops at the first failure | Awaited |

## pipe and flow

`pipe` passes a value through functions from left to right. `flow` builds a new function from a chain of functions.

```ts
import assert from "node:assert/strict";
import { flow, pipe } from "plgg";

const trim = (s: string) => s.trim();
const upper = (s: string) => s.toUpperCase();
const exclaim = (s: string) => s + "!";

assert.equal(pipe("  hi ", trim, upper, exclaim), "HI!");

const shout = flow(trim, upper, exclaim);
assert.equal(shout(" ok "), "OK!");
```

plgg functions take configuration first and data last. `mapResult(f)` returns "a function that takes a `Result`", so it drops straight into a `pipe`.

## cast

`cast` applies functions that return `Result` in order and stops at the first failure. Use it for validation.

```ts
import assert from "node:assert/strict";
import {
  asInt,
  cast,
  refine,
  type Int,
} from "plgg";

const asPercent = (v: unknown) =>
  cast(
    v,
    asInt,
    refine((n: Int) => n >= 0, "negative"),
    refine((n: Int) => n <= 100, "over 100"),
  );

assert.equal(asPercent(42).content, 42);
const over = asPercent(120);
assert.ok(over.isErr());
assert.equal(over.content.content.message, "over 100");
```

## proc

`proc` joins functions that return plain values, `Result`s and `Promise`s. It stops at an `Err` and awaits a `Promise` before passing its value on. It returns `Promise<Result<T, Error>>`.

```ts
import assert from "node:assert/strict";
import {
  asStr,
  proc,
  tryCatch,
  type Str,
} from "plgg";

const saved: string[] = [];
const save = async (key: string) =>
  saved.push(key);

const register = (input: unknown) =>
  proc(
    input,
    asStr,
    (key: Str) => key.content.toLowerCase(),
    tryCatch(save),
  );

const ok = await register("East");
assert.ok(ok.isOk());
assert.deepEqual(saved, ["east"]);

const ng = await register("");
assert.ok(ng.isErr());
assert.equal(ng.content.__tag, "InvalidError");
assert.deepEqual(saved, ["east"]);
```

If a `Promise` inside `proc` rejects, `proc` itself rejects. Wrap outside APIs in `tryCatch` before passing them in; then a rejection becomes an `Err` holding a `Defect`.

## Which one

- Just transforming a value: `pipe`
- Reusing the same transformation: `flow`
- Validating `unknown`: `cast`
- Validation followed by async work, such as saving: `proc`

## Next

- [match](/concepts/match/)
- [Server and client](/packages/plgg-server/): HTTP handlers written with `proc`
