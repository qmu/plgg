# Representing absence and failure

A stock count of zero, an unknown product, and an unavailable ledger call for different actions. Returning a number for all three can turn an outage into an apparent stockout. Use a `Result` for whether the read succeeded. Within its success branch, use an `Option` for whether the ledger contained that product.

## Read the two tags in order

The display function knows nothing about the ledger driver. Feed it the three possible outcomes to check what a customer would see.

```ts
import assert from "node:assert/strict";
import {
  box,
  fromNullable,
  matchOption,
  matchResult,
  ok,
  err,
  type Box,
  type Option,
  type Result,
} from "plgg";

type Unavailable = Box<"Unavailable", string>;
type Stock = Result<Option<number>, Unavailable>;

const ledger = new Map([["clip", 0]]);
const read = (sku: string): Stock =>
  ok(fromNullable(ledger.get(sku)));

const stockLabel = matchResult(
  (_reason: Unavailable): string => "Try again",
  matchOption(
    (): string => "Unknown product",
    (count: number): string => String(count),
  ),
);

assert.equal(stockLabel(read("clip")), "0");
assert.equal(
  stockLabel(read("pen")),
  "Unknown product",
);
assert.equal(
  stockLabel(err(box("Unavailable")("offline"))),
  "Try again",
);
```

`fromNullable` treats only `null` and `undefined` as absent. A recorded zero reaches the screen as `Ok(Some(0))`. An unknown product yields `Ok(None)`, so a prompt to retry the read would be misleading. `Unavailable` is an application-defined failure. It can carry a diagnostic for logs while the display tells the customer what they can do.

`box` pairs a runtime tag with a payload. Here the tag names a kind of failure. A log can keep the payload for diagnosis while the display uses the tag to choose an action.

## Decide when a missing value becomes an error

A listing can display an unknown product. An order requires one. Convert absence into a reason at the order entry point and the same ledger read can serve both callers.

```ts
import assert from "node:assert/strict";
import {
  chainResult,
  err,
  mapResult,
  none,
  ok,
  okOr,
  some,
  type Option,
  type Result,
} from "plgg";

type Reason = "offline" | "unknown product";
type Read = Result<Option<number>, Reason>;
const requireCount = (count: Option<number>) =>
  okOr<Reason>("unknown product")(count);
const forOrder = chainResult(requireCount);

const absent: Read = ok(none());
const nested = mapResult(requireCount)(absent);
assert.ok(nested.isOk());
assert.ok(nested.content.isErr());
assert.equal(nested.content.content, "unknown product");
const missing = forOrder(absent);
assert.equal(missing.__tag, "Err");
assert.equal(missing.content, "unknown product");
assert.equal(
  forOrder(err("offline")).content,
  "offline",
);
assert.equal(forOrder(ok(some(0))).content, 0);
```

`mapResult` wraps whatever the callback returns as a success. In the first assertion, the outer tag is still `Ok` even though its payload is an `Err`. `chainResult` returns the callback's result directly, leaving the order code one failure branch to handle. Converting the whole read to an `Option` would discard the reason needed to choose between registering a product and restoring the ledger connection.

When the user needs a different action for each kind of failure, give the reasons distinct tags and branch with `match`. When you extend the union, a match that enumerates its cases is checked for the missing case. A default branch also accepts the new variant. [Tests for matching by tag](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg/src/Flowables/match.spec.ts)

Suppose a failed ledger read can require either restoring a connection or requesting access. Give each reason its own tag and let the display choose the action. Remove the `Denied` branch below and the match can no longer satisfy the declared string return type.

```ts
import assert from "node:assert/strict";
import {
  box,
  match,
  pattern,
  type Box,
} from "plgg";

type Failure =
  | Box<"Offline", string>
  | Box<"Denied", string>;
const action = (f: Failure): string =>
  match(f)(
    [pattern("Offline")(), () => "Reconnect"],
    [
      pattern("Denied")(),
      (e) => "Request access to " + e.content,
    ],
  );

assert.equal(
  action(box("Offline")("ledger")),
  "Reconnect",
);
assert.equal(
  action(box("Denied")("stock")),
  "Request access to stock",
);
```

To produce a failure value from a rejected storage promise, see [Sequencing asynchronous work](/concepts/async/).
