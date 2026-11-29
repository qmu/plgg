# Option and Result

plgg domain code has no `null`, no `undefined` and no `throw`. Absence is `Option<T>`; failure is `Result<T, E>`.

| Situation | Type | Variants |
| --- | --- | --- |
| A value may be missing | `Option<T>` | `Some<T>` or `None` |
| Success or failure | `Result<T, E>` | `Ok<T>` or `Err<E>` |

Both are plain data with `__tag` and `content`.

```plgg-flow
node World at 0 -150 label "value from outside"
node Opt at -150 -50 label "Option<T>: may be absent"
node Res at 150 -50 label "Result<T, E>: may fail"
node Some at -225 50 label "Some<T>"
node None at -75 50 label "None"
node Ok at 75 50 label "Ok<T>"
node Err at 225 50 label "Err<E>"
node Fold at 0 150 label "matchOption / matchResult"
World -> Opt
World -> Res
Opt -> Some
Opt -> None
Res -> Ok
Res -> Err
Some -> Fold
None -> Fold
Ok -> Fold
Err -> Fold
```

Values from outside go into an `Option` when they may be absent, and into a `Result` when the work may fail. Each has exactly two shapes, and a function that handles both shapes turns it back into one value at the end.

## Option

`fromNullable` turns a value that may be `null` or `undefined` into an `Option`. Use it where you read from the outside world: `Map#get`, array elements, the DOM.

```ts
import assert from "node:assert/strict";
import { chainOption, fromNullable, getOr, mapOption, matchOption,
  none, pipe, some, type Option } from "plgg";

const prices = new Map([
  ["pen", 120],
  ["ink", 300],
]);
const priceOf = (sku: string): Option<number> =>
  fromNullable(prices.get(sku));

// transform only when there is a value
const withTax = (sku: string) =>
  pipe(
    priceOf(sku),
    mapOption((p: number) => Math.round(p * 1.1)),
  );
assert.deepEqual(withTax("pen"), some(132));
assert.deepEqual(withTax("cap"), none());

// chain steps that return Option
const firstOf = (list: readonly string[]) =>
  fromNullable(list[0]);
assert.deepEqual(
  pipe(firstOf(["ink"]), chainOption(priceOf)),
  some(300),
);

// take the value, or a default
assert.equal(pipe(priceOf("cap"), getOr(0)), 0);

// handle both cases
const label = matchOption(
  (): string => "out of stock",
  (p: number): string => `${p} yen`,
);
assert.equal(label(priceOf("pen")), "120 yen");
assert.equal(label(priceOf("cap")), "out of stock");
```

## Result

A function that can fail returns `ok(value)` or `err(reason)`.

```ts
import assert from "node:assert/strict";
import { chainResult, err, mapErr, mapResult, matchResult, ok, pipe,
  type Result } from "plgg";

type Reason = "empty" | "too long";

const asTitle = (
  s: string,
): Result<string, Reason> =>
  s === ""
    ? err("empty")
    : s.length > 20
      ? err("too long")
      : ok(s);

const slug = (s: string): Result<string, Reason> =>
  pipe(
    asTitle(s),
    mapResult((t: string) =>
      t.toLowerCase().replaceAll(" ", "-"),
    ),
  );

assert.equal(slug("Hello World").content, "hello-world");
assert.ok(slug("").isErr());
assert.equal(slug("").content, "empty");

// change the failure type
const asMessage = mapErr((r: Reason) =>
  r === "empty" ? "Please enter a title" : "20 characters or fewer",
);
assert.equal(
  asMessage(slug("")).content,
  "Please enter a title",
);

// chain steps that return Result: stops at the first failure
const twice = (s: string) =>
  pipe(slug(s), chainResult(asTitle));
assert.equal(twice("a b").content, "a-b");

// finally, fold to one value
const view = matchResult(
  (r: Reason): string => "error: " + r,
  (t: string): string => "ok: " + t,
);
assert.equal(view(slug("x")), "ok: x");
```

## Between Option and Result

| To | Use |
| --- | --- |
| Fail when an `Option` is empty | `okOr(reason)` |
| Drop a `Result`'s failure and get an `Option` | `toOption` |
| Turn a throwing function into one that returns `Result` | `tryCatch` |

```ts
import assert from "node:assert/strict";
import { fromNullable, okOr, pipe, tryCatch } from "plgg";

const env: Record<string, string | undefined> = {
  HOME: "/home/ada",
};
const required = (key: string) =>
  pipe(
    fromNullable(env[key]),
    okOr(`${key} is not set`),
  );
assert.equal(required("HOME").content, "/home/ada");
assert.ok(required("PORT").isErr());
assert.equal(
  required("PORT").content,
  "PORT is not set",
);

const parse = tryCatch((s: string): unknown =>
  JSON.parse(s),
);
assert.ok(parse("{}").isOk());
assert.ok(parse("{").isErr());
```

Use `tryCatch` once, at the boundary with outside libraries. Domain code does not write `try`/`catch`.

## Next

- [pipe, cast and proc](/concepts/composition/)
- [match](/concepts/match/)
