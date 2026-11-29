# plgg

The core package. It provides `Option` and `Result`, value validation (casters), composition with `pipe`, `cast` and `proc`, and exhaustive `match`. Every other plgg package is built on it. It has no dependencies.

## Install

```sh
npm install plgg
```

```plgg-flow
node Unknown at -180 0 label "unknown"
node Caster at -180 72 label "caster asInt, asStr"
node Res at -180 165 label "Result<T, InvalidError>"
node Nullable at 60 0 label "nullable value"
node FromNull at 60 72 label "fromNullable"
node Opt at 60 165 label "Option<T>"
node Compose at 60 237 label "pipe / cast / proc"
node Match at 244 237 label "match"
node Value at 244 341 label "one value"
Unknown -> Caster
Caster -> Res "validate"
Nullable -> FromNull
FromNull -> Opt
Res -> Compose step
Opt -> Compose
Compose -> Match
Match -> Value "every case"
```

A value from outside becomes a `Result` through a caster in the left column, or an `Option` through `fromNullable` in the right column. Below the right column you join steps with `pipe` and the others, and `match` to its right handles every case to bring it back to the one value below. The sections below follow the figure from the top down.

## Validation (casters)

A caster takes `unknown` and returns `Result<T, InvalidError>`. Values from outside (request bodies, config files, form input) go through a caster first.

```ts
import assert from "node:assert/strict";
import { asBool, asInt, asStr, asTime, asVecOf, isErr } from "plgg";

assert.equal(asInt(42).content, 42);
assert.ok(isErr(asInt(1.5)));
assert.ok(isErr(asStr("")));
assert.equal(asStr("Ada").content.content, "Ada");
assert.equal(asBool(true).content, true);

const when = asTime("2025-04-01T00:00:00Z");
assert.ok(when.isOk());
assert.equal(
  when.content.toISOString(),
  "2025-04-01T00:00:00.000Z",
);

// Validate every element of an array
assert.deepEqual(asVecOf(asInt)([1, 2]).content, [
  1, 2,
]);
assert.ok(isErr(asVecOf(asInt)([1, "2"])));
```

`asStr` accepts a non-empty string and returns a `Str` (`Box<"Str", string>`). Use `asSoftStr` when an empty string is allowed too.

Objects are validated with `cast` plus `forProp` and `forOptionProp`. Failures are collected per property.

```ts
import assert from "node:assert/strict";
import { asInt, asObj, asSoftStr, cast, forOptionProp, forProp, isErr,
  isSome, refine, type Int } from "plgg";

const asBook = (v: unknown) =>
  cast(
    v,
    asObj,
    forProp("title", asSoftStr),
    forProp(
      "pages",
      (p: unknown) =>
        cast(
          p,
          asInt,
          refine((n: Int) => n > 0, "pages must be positive"),
        ),
    ),
    forOptionProp("isbn", asSoftStr),
  );

const book = asBook({ title: "SICP", pages: 657 });
assert.ok(book.isOk());
assert.equal(book.content.pages, 657);
assert.ok(!isSome(book.content.isbn));

const bad = asBook({ pages: 0 });
assert.ok(isErr(bad));
assert.equal(bad.content.content.sibling.length, 2);
```

[Types first](/concepts/types/) shows how to write casters for your own types.

## Option

A value that may be missing is an `Option<T>`. Turn `null` or `undefined` into an `Option` at the boundary with `fromNullable`.

```ts
import assert from "node:assert/strict";
import { chainOption, fromNullable, getOr, mapOption, none, okOr, pipe,
  some } from "plgg";

const stock = new Map([["pen", 3]]);
const countOf = (sku: string) =>
  fromNullable(stock.get(sku));

assert.deepEqual(countOf("pen"), some(3));
assert.deepEqual(countOf("ink"), none());

assert.equal(
  pipe(
    countOf("pen"),
    mapOption((n: number) => n * 2),
    getOr(0),
  ),
  6,
);

const positive = (n: number) =>
  n > 0 ? some(n) : none();
assert.deepEqual(
  pipe(countOf("pen"), chainOption(positive)),
  some(3),
);

// Fail when empty
const required = pipe(
  countOf("ink"),
  okOr("ink is not stocked"),
);
assert.ok(required.isErr());
assert.equal(required.content, "ink is not stocked");
```

## Result

Code that can fail returns `ok(value)` or `err(reason)`. It does not `throw`.

```ts
import assert from "node:assert/strict";
import { chainResult, err, isNone, mapErr, mapResult, matchResult, ok,
  pipe, toOption, tryCatch, type Result } from "plgg";

const parsePort = (
  s: string,
): Result<number, string> => {
  const n = Number(s);
  return Number.isInteger(n) && n > 0 && n < 65536
    ? ok(n)
    : err(`invalid port: ${s}`);
};

const nonPrivileged = (
  n: number,
): Result<number, string> =>
  n >= 1024 ? ok(n) : err("privileged port");

const check = (s: string) =>
  pipe(
    parsePort(s),
    chainResult(nonPrivileged),
    mapResult((n: number) => `:${n}`),
  );

assert.equal(check("8080").content, ":8080");
assert.equal(check("80").content, "privileged port");
assert.equal(check("x").content, "invalid port: x");

const label = matchResult(
  (e: string): string => "NG " + e,
  (s: string): string => "OK " + s,
);
assert.equal(label(check("3000")), "OK :3000");

// Change the failure type, or drop the failure
assert.equal(
  pipe(
    check("80"),
    mapErr((e: string) => e.length),
  ).content,
  15,
);
assert.ok(isNone(toOption(check("80"))));

// Turn a throwing function into a Result
const parse = tryCatch((s: string): unknown =>
  JSON.parse(s),
);
assert.ok(parse("[1]").isOk());
assert.ok(parse("[").isErr());
```

## pipe, cast and proc

`pipe` passes a value through functions in order. `cast` applies functions that return `Result` in order and stops at the first failure. `proc` does the same and also awaits `Promise`s.

```ts
import assert from "node:assert/strict";
import { asSoftStr, cast, flow, ok, pipe, proc, refine, tryCatch
} from "plgg";

const slug = flow(
  (s: string) => s.trim(),
  (s: string) => s.toLowerCase(),
  (s: string) => s.replaceAll(" ", "-"),
);
assert.equal(pipe("  Hello World ", slug), "hello-world");

const asSlug = (v: unknown) =>
  cast(
    v,
    asSoftStr,
    refine((s: string) => s.trim() !== "", "empty"),
    (s: string) => ok(slug(s)),
  );
assert.equal(asSlug(" A B ").content, "a-b");
assert.ok(asSlug("  ").isErr());

const saved: string[] = [];
const save = async (s: string) => {
  saved.push(s);
  return s;
};

const register = (v: unknown) =>
  proc(v, asSlug, tryCatch(save));

const done = await register("New Post");
assert.ok(done.isOk());
assert.deepEqual(saved, ["new-post"]);
assert.ok((await register("")).isErr());
assert.deepEqual(saved, ["new-post"]);
```

See [pipe, cast and proc](/concepts/composition/) and [Asynchronous code](/concepts/async/) for details.

## match

Branch on a union of `Box` values with `match`. If a case is not handled, the code does not compile.

```ts
import assert from "node:assert/strict";
import { box, match, otherwise, pattern, type Box } from "plgg";

type Paid = Box<"Paid", { amount: number }>;
type Refunded = Box<"Refunded", { amount: number }>;
type Pending = Box<"Pending", { since: string }>;
type Payment = Paid | Refunded | Pending;

const paid = box("Paid");
const pending = box("Pending");
const paid$ = pattern("Paid");
const refunded$ = pattern("Refunded");
const pending$ = pattern("Pending");

const balance = (p: Payment): number =>
  match(p)(
    [paid$(), (x: Paid) => x.content.amount],
    [refunded$(), (x: Refunded) => -x.content.amount],
    [pending$(), () => 0],
  );

assert.equal(balance(paid({ amount: 500 })), 500);
assert.equal(
  balance(pending({ since: "2025-04-01" })),
  0,
);

// Match part of the content; otherwise takes the rest
const isFree = (p: Payment): boolean =>
  match(p)(
    [paid$({ amount: 0 }), () => true],
    [otherwise, () => false],
  );
assert.equal(isFree(paid({ amount: 0 })), true);
assert.equal(isFree(paid({ amount: 1 })), false);
```

`Option` and `Result` are `Box` values too, so `some$`, `none$`, `ok$` and `err$` work as patterns. See [match](/concepts/match/).

## JSON

`decodeJson` and `encodeJson` are `JSON.parse` and `JSON.stringify` returning `Result` instead of throwing. A decoded value is `unknown`, so pass it to a caster next.

```ts
import assert from "node:assert/strict";
import { asInt, asObj, cast, decodeJson, encodeJson, forProp,
  fromJsonReady, some, toJsonReady } from "plgg";

const body = cast(
  '{"id":7}',
  decodeJson,
  asObj,
  forProp("id", asInt),
);
assert.ok(body.isOk());
assert.equal(body.content.id, 7);

assert.ok(decodeJson("{").isErr());
assert.equal(encodeJson({ a: [1] }).content, '{"a":[1]}');

// Make a value holding an Option JSON-ready, and back
const ready = toJsonReady({ note: some("hi") });
const back = fromJsonReady(
  JSON.parse(JSON.stringify(ready)),
);
assert.deepEqual(back, { note: some("hi") });
```

## Errors

Every plgg failure value is a `Box`. A validation failure is an `InvalidError`; an unexpected exception is a `Defect`. `matchPlggError` handles each kind.

```ts
import assert from "node:assert/strict";
import { defect, invalidError, matchPlggError, plggErrorMessage,
  tryCatch } from "plgg";

const describe = matchPlggError({
  invalid: (e) => `400 ${e.content.message}`,
  serialize: () => "500",
  deserialize: () => "500",
  defect: (e) => `500 ${e.content.message}`,
});

assert.equal(
  describe(invalidError({ message: "bad id" })),
  "400 bad id",
);
assert.equal(
  describe(defect("disk full")),
  "500 disk full",
);
assert.equal(
  plggErrorMessage(invalidError({ message: "x" })),
  "x",
);

// An exception caught by tryCatch becomes a Defect
const boom = tryCatch((s: string): number => {
  throw new Error(s);
})("boom");
assert.ok(boom.isErr());
assert.equal(boom.content.__tag, "Defect");
```

To show an error to a person, use `printPlggError(error)`. It writes the error, including the `sibling`s of an `InvalidError`, to standard error.

## Main API

### Composition

| Name | Description |
| --- | --- |
| `pipe(x, f, g, …)` | Pass a value through functions in order |
| `flow(f, g, …)` | Build a function from a chain of functions |
| `cast(x, f, g, …)` | Apply functions returning `Result` in order, stopping at a failure |
| `proc(x, f, g, …)` | Apply functions returning a value, `Result` or `Promise` in order, stopping at a failure |
| `match(x)(…)` | Branch exhaustively on tags or literals |
| `tryCatch(f)` | Turn a throwing function into one that returns `Result` |

### Option functions

| Name | Description |
| --- | --- |
| `some(x)`, `none()` | Build an `Option` |
| `fromNullable(x)` | `null`/`undefined` to `None`, anything else to `Some` |
| `isSome`, `isNone` | Test which it is |
| `mapOption(f)`, `chainOption(f)` | Transform or chain only when there is a value |
| `matchOption(onNone, onSome)` | Handle both cases |
| `getOr(fallback)` | Use a default when empty |
| `okOr(error)` | `Err` when empty |

### Result functions

| Name | Description |
| --- | --- |
| `ok(x)`, `err(e)` | Build a `Result` |
| `isOk`, `isErr` | Test which it is |
| `mapResult(f)`, `mapErr(f)` | Transform the success or the failure |
| `chainResult(f)` | Chain the next step only on success |
| `matchResult(onErr, onOk)` | Handle both cases |
| `toOption` | Drop the failure and get an `Option` |

### Casters

| Name | Type on success |
| --- | --- |
| `asSoftStr`, `asStr` | `string`; a non-empty `Str` |
| `asNum`, `asInt`, `asFloat`, `asBigInt` | Numbers |
| `asBool` | A boolean |
| `asTime` | `Date` |
| `asBin` | Bytes |
| `asAlphabet`, `asAlphanumeric`, `asCamelCase`, `asKebabCase`, `asSnakeCase`, `asPascalCase` | Strings of a fixed shape |
| `asObj`, `asDictOf(f)` | An object; a dictionary whose values all pass `f` |
| `asVec`, `asVecOf(f)` | An array; an array whose elements all pass `f` |
| `forProp(key, f)`, `forOptionProp(key, f)` | Validate one property |
| `refine(pred, message)` | Fail when a condition is not met |

### Box and tags

| Name | Description |
| --- | --- |
| `box(tag)(content)` | Build a `Box` |
| `unbox(b)` | Take the content out of a `Box` |
| `pattern(tag)(partial?)` | Build a pattern for `match` |
| `otherwise` | Match everything left in a `match` |
| `some$`, `none$`, `ok$`, `err$` | Patterns for `Option` and `Result` |
| `hasTag`, `isBoxWithTag` | Test a tag |

### JSON functions

| Name | Description |
| --- | --- |
| `decodeJson(text)` | Read JSON, returning `Result<unknown, InvalidError>` |
| `encodeJson(value)` | Write a JSON string, returning `Result<string, InvalidError>` |
| `toJsonReady`, `fromJsonReady` | Convert values holding `Option`s or `Date`s to and from a JSON-ready shape |

### Error types and functions

| Name | Description |
| --- | --- |
| `InvalidError`, `invalidError({ message, sibling? })` | A validation failure; the list of failures is in `sibling` |
| `Defect`, `defect(message, cause?)` | An unexpected failure, such as an exception caught by `tryCatch` |
| `PlggError`, `matchPlggError(handlers)` | The union of plgg errors, and a branch over it |
| `printPlggError`, `plggErrorMessage` | Make an error readable |

## Related

- [Types first](/concepts/types/)
- [Option and Result](/concepts/option-result/)
- [pipe, cast and proc](/concepts/composition/)
- [match](/concepts/match/)
- [plgg-parser](/packages/plgg-parser/)
- [plgg-test](/packages/plgg-test/)
