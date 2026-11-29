# Asynchronous code

plgg has no async runtime of its own. Async work is an ordinary `Promise`, and work that can fail is `Promise<Result<T, E>>`, which plgg calls `PromisedResult<T, E>`.

```plgg-flow
node Ext at -180 -160 label "external async fn"
node TC at -180 -50 label "tryCatch"
node PR at 20 -50 label "PromisedResult<T, E>"
node Proc at -120 50 label "proc: one by one"
node Ok at -270 150 label "Ok<T>"
node Err at -120 150 label "Err<Defect | E>"
node All at 180 50 label "Promise.all: parallel"
node Arr at 180 150 label "Result<T, E>[]"
Ext -> TC "may reject"
TC -> PR
PR -> Proc step
Proc -> Ok
Proc -> Err "first Err"
PR -> All
All -> Arr
```

The figure shows where an async value goes. Wrap an external function with `tryCatch` to get a `PromisedResult`. Pass it to `proc` to run steps in order, or to `Promise.all` to run them in parallel.

## From exceptions to Result

Outside libraries report failure with a rejected `Promise`. Wrap them in `tryCatch` and a rejection becomes an `Err`.

```ts
import assert from "node:assert/strict";
import { isErr, tryCatch } from "plgg";

const fetchUser = async (id: string) => {
  if (id === "") throw new Error("empty id");
  return { id };
};

const safeFetch = tryCatch(fetchUser);

const found = await safeFetch("u1");
assert.ok(found.isOk());
assert.equal(found.content.id, "u1");

const failed = await safeFetch("");
assert.ok(isErr(failed));
assert.equal(failed.content.__tag, "Defect");
```

`Defect` is plgg's error for an unexpected failure. The original exception is kept in `cause`.

## In sequence

`proc` waits for each step's `Promise` before passing its value on. If a step produces an `Err`, the remaining steps do not run.

```ts
import assert from "node:assert/strict";
import { proc, tryCatch } from "plgg";

const read = (_key: string): Promise<string> =>
  Promise.reject(new Error("closed"));

let calls = 0;
const result = await proc("a", tryCatch(read), (s: string) => {
  calls++;
  return s.length;
});

assert.ok(result.isErr());
assert.equal(calls, 0);
```

Pass a function without `tryCatch` and the `Promise` that `proc` returns rejects. Always wrap outside APIs first.

## In parallel

To run several tasks at once, await them with `Promise.all` and look at the array of results.

```ts
import assert from "node:assert/strict";
import { isErr, isOk, ok, err, type Result } from "plgg";

const lookup = async (
  id: number,
): Promise<Result<string, string>> =>
  id > 0 ? ok(`item-${id}`) : err(`bad id ${id}`);

const results = await Promise.all(
  [1, 2, -1].map(lookup),
);
assert.deepEqual(
  results.filter(isOk).map((r) => r.content),
  ["item-1", "item-2"],
);
assert.deepEqual(
  results.filter(isErr).map((r) => r.content),
  ["bad id -1"],
);
```

## Next

- [Server and client](/packages/plgg-server/)
- [Databases](/packages/plgg-sql/)
