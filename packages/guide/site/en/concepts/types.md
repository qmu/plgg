# Types first

plgg code starts with a type. Once the type is decided, you add a function that builds values of it and a function that validates outside values as it.

1. **Type**: `type Email = Box<"Email", string>`
2. **Guard**: `isEmail(v): v is Email`
3. **Caster**: `asEmail(v: unknown): Result<Email, InvalidError>`

Values are always built through named functions. Call sites do not assemble object literals.

```plgg-flow
node Unk at -220 -110 label "unknown"
node Soft at -60 -110 label "asSoftStr"
node Ref at 100 -110 label "refine"
node Map at 180 0 label "mapResult(box(\"Email\"))"
node Email at 180 110 label "Email = Box<\"Email\", string>"
node Guard at -120 110 label "isEmail(v): v is Email"
node Err at -60 0 label "Err<InvalidError>"
Unk -> Soft
Soft -> Ref "string"
Ref -> Map "passes"
Map -> Email "Ok"
Guard -> Email "narrows"
Soft -> Err "not string"
Ref -> Err "fails"
```

The figure is the inside of `asEmail`, built below. Only a value that passes all three functions, `asSoftStr`, `refine` and `mapResult`, becomes an `Email`; anything that drops out becomes `Err`. The guard `isEmail` tells whether a value you already hold is an `Email`.

## Box: a named value

`Box<TAG, CONTENT>` pairs a tag with content. Two boxes with the same `string` inside are different types when their tags differ.

```ts
import assert from "node:assert/strict";
import { box, type Box } from "plgg";

type UserId = Box<"UserId", string>;
type OrderId = Box<"OrderId", string>;

const userId = box("UserId");
const orderId = box("OrderId");

const u: UserId = userId("u-1");
const o: OrderId = orderId("u-1");

assert.equal(u.__tag, "UserId");
assert.equal(u.content, o.content);
// const wrong: UserId = o; // type error: an OrderId is not a UserId
```

A box is a plain `{ __tag, content }` object. It serializes to JSON and survives structured cloning.

## Casters: from unknown to a type

A caster takes `unknown` and returns a `Result`. plgg ships casters for the basic types.

| Caster | Accepts | Type on success |
| --- | --- | --- |
| `asSoftStr` | Any string, including empty | `SoftStr` (`string`) |
| `asStr` | A non-empty string | `Str` (a Box) |
| `asNum` | A finite number | `Num` (`number`) |
| `asInt` | An integer | `Int` (`number`) |
| `asBool` | A boolean | `Bool` |
| `asTime` | A value readable as a date | `Time` (`Date`) |
| `asObj` | An object | `Obj` |
| `asVecOf(f)` | An array whose every element passes `f` | `Vec<T>` |

Casters for your own types are built from these.

```ts
import assert from "node:assert/strict";
import { asSoftStr, box, chainResult, isErr, pipe, refine, mapResult,
  type Box, type InvalidError, type Result } from "plgg";

type Email = Box<"Email", string>;

const asEmail = (
  v: unknown,
): Result<Email, InvalidError> =>
  pipe(
    asSoftStr(v),
    chainResult(
      refine(
        (s: string) => /^[^@\s]+@[^@\s]+$/.test(s),
        "not an email address",
      ),
    ),
    mapResult((s: string) => box("Email")(s)),
  );

const ok = asEmail("ada@example.com");
assert.ok(ok.isOk());
assert.equal(ok.content.content, "ada@example.com");

const ng = asEmail("ada");
assert.ok(isErr(ng));
assert.equal(
  ng.content.content.message,
  "not an email address",
);
```

## Validating objects

`cast` takes a value and validation functions, and applies them in order. `forProp` validates one property; `forOptionProp` validates an optional property as an `Option`.

```ts
import assert from "node:assert/strict";
import { asObj, asSoftStr, asStr, cast, forOptionProp, forProp, isErr,
  isSome, type InvalidError, type Obj, type Option, type Result,
  type Str } from "plgg";

type Profile = Obj<{
  name: Str;
  bio: Option<string>;
}>;

const asProfile = (
  v: unknown,
): Result<Profile, InvalidError> =>
  cast(
    v,
    asObj,
    forProp("name", asStr),
    forOptionProp("bio", asSoftStr),
  );

const full = asProfile({ name: "Ada", bio: "math" });
assert.ok(full.isOk());
assert.ok(isSome(full.content.bio));

const short = asProfile({ name: "Ada" });
assert.ok(short.isOk());
assert.ok(!isSome(short.content.bio));

const bad = asProfile({ bio: 1 });
assert.ok(isErr(bad));
assert.deepEqual(
  bad.content.content.sibling.map(
    (e) => e.content.message,
  ),
  ["Property 'name' not found", "1 is not a string"],
);
```

A failure does not stop at the first problem: every property's failure is collected in `sibling`, ready to show next to a form.

An optional property that holds `null` fails. In plgg, "missing" is written by leaving the property out, not by `null`.

## Why not `as`

`value as User` silences the type error, but nobody has checked that the value is a `User`. In plgg only casters give types. Since only values that went through a caster carry the type, a typed value is a validated one.

## Next

- [Option and Result](/concepts/option-result/)
- [pipe, cast and proc](/concepts/composition/)
