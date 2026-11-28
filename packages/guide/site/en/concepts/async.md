# Sequencing asynchronous work

When a write depends on validation, the time at which you start the write matters. Creating both promises up front starts the write even if validation later fails. Pass functions to `proc` so it can start each step after the previous one completes. It unwraps a successful result for the next step and skips the remaining functions after an `Err`.

## Observe which writes actually ran

Pass the storage operation in as a function. A recording implementation lets the test observe the calls in addition to checking the final value.

```ts
import assert from "node:assert/strict";
import {
  asStr,
  isErr,
  isOk,
  proc,
  tryCatch,
  type Str,
} from "plgg";

const register =
  (write: (key: string) => Promise<number>) =>
  (input: unknown) =>
    proc(input, asStr, (key: Str) =>
      tryCatch(write)(key.content),
    );

const calls: string[] = [];
const save = register(async (key) =>
  calls.push(key),
);

const invalid = await save("");
assert.ok(isErr(invalid));
assert.equal(invalid.content.__tag, "InvalidError");
assert.deepEqual(calls, []);
const saved = await save("east");
assert.ok(isOk(saved));
assert.equal(saved.content, 1);
assert.deepEqual(calls, ["east"]);

const closed = register(() =>
  Promise.reject(new Error("store closed")),
);
const failed = await closed("west");
assert.ok(isErr(failed));
assert.equal(failed.content.__tag, "Defect");
```

`push` returns the new length. The call with `east` succeeds with that number. After the empty input, the array is still empty. A rejected storage call becomes `Err(Defect)` through `tryCatch`, while a bad name remains an `InvalidError`. The caller can distinguish a problem the user can correct from a storage failure.

## Catch rejection where the promise is created

`proc` awaits its initial input before it starts stepping through the functions. A rejected promise supplied there rejects `proc` itself. A promise rejected by the final function also rejects the call. Move the same function into the middle and the next step awaits its promise. For the ordinary Error below, that step returns `Err(Defect)` and skips its callback. Wrap a fallible external call with `tryCatch` at its source so its result has the same shape wherever you place it in the sequence.

```ts
import assert from "node:assert/strict";
import { proc, tryCatch } from "plgg";

const read = (_key: string): Promise<string> =>
  Promise.reject(new Error("closed"));

await assert.rejects(
  proc(read("a"), (s) => s.length),
  /closed/,
);
await assert.rejects(proc("a", read), /closed/);

let nextCalls = 0;
const middle = await proc("a", read, (s) => {
  nextCalls++;
  return s.length;
});
assert.ok(middle.isErr());
assert.equal(middle.content.__tag, "Defect");
assert.equal(nextCalls, 0);

const safeRead = tryCatch(read);
assert.equal(
  (await proc("a", safeRead)).__tag,
  "Err",
);
```

The return type of `proc` includes the failures from its steps plus `Defect`. Translate them into HTTP status codes or screen messages after any decision that needs the original reason, such as whether to retry. A short circuit prevents future calls. It cannot undo an earlier write. To reverse two updates as a unit, use a [SQL transaction](/storage/).

For a caller that displays a different action for each reason, see [Representing absence and failure](/concepts/result/). For a synchronous transformation, `pipe` passes each return value to the next function. Use `flow` to package the same sequence for reuse. Both pass a `Result` through unchanged until you supply a function that handles its tag. [Implementation of proc](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg/src/Flowables/proc.ts)
