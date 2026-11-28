# Validating JSON records

A JSON parser can read a seat request without knowing whether the application can accept it. Suppose every request needs a nonempty reference, and the sender may include a note, even an empty one. Separate parsing the text from checking these two fields. A form that already produces an object can use the same field checks.

## Read required and optional fields

### `application.ts`

```ts
import {
  asObj,
  asSoftStr,
  asStr,
  cast,
  chainResult,
  decodeJson,
  forOptionProp,
  forProp,
  matchOption,
  pipe,
  type InvalidError,
  type Obj,
  type Option,
  type Result,
  type Str,
} from "plgg";

export type Application = Obj<{
  ref: Str;
  note: Option<string>;
}>;

export const readReference = (value: unknown) =>
  pipe(asSoftStr(value), chainResult(asStr));

export const asApplication = (
  value: unknown,
): Result<Application, InvalidError> =>
  cast(
    value,
    asObj,
    forProp("ref", readReference),
    forOptionProp("note", asSoftStr),
  );

export const readApplication = (body: string) =>
  pipe(
    decodeJson(body),
    chainResult(asApplication),
  );

type Wire = Readonly<{
  ref: string;
  note?: string;
}>;

export const toWire = (a: Application): Wire =>
  matchOption(
    (): Wire => ({ ref: a.ref.content }),
    (note: string): Wire => ({
      ref: a.ref.content,
      note,
    }),
  )(a.note);
```

`chainResult` calls `asApplication` only after JSON parsing succeeds. After `asObj` accepts the record, `forProp` checks the reference and replaces it with a `Str`. That replacement is what makes the return type's `ref: Str` true. The converter `asStr` also accepts an object already shaped like a `Str`. A JSON sender could supply such an object. To enforce the string-only wire format, `readReference` first uses `asSoftStr` to require a string, then `asStr` to reject the empty string and wrap the value.

An omitted note becomes `None`. An empty note becomes `Some("")`. A present `null` reaches the string validator and fails. The outbound function preserves this distinction and explicitly selects the fields to send. That matters if the sender added extra keys, because `forProp` preserves the other properties of the input.

## Return both problems from one submission

Save this example as `check-input.ts` beside `application.ts` and run `node check-input.ts`. A case with two bad fields catches a change that starts returning only the first problem.

### `check-input.ts`

```ts
import assert from "node:assert/strict";
import { isErr, mapResult } from "plgg";
import {
  readApplication,
  toWire,
} from "./application.ts";

const roundTrip = (body: string) =>
  mapResult(toWire)(readApplication(body));

assert.deepEqual(
  roundTrip('{"ref":"R1","extra":7}').content,
  { ref: "R1" },
);
assert.deepEqual(
  roundTrip('{"ref":"R1","note":""}').content,
  { ref: "R1", note: "" },
);

const bad = readApplication('{"note":17}');
assert.ok(isErr(bad));
assert.deepEqual(
  bad.content.content.sibling.map((e) => e.content.message),
  ["Property 'ref' not found", "17 is not a string"],
);
assert.equal(
  readApplication('{"ref":{"__tag":"Str","content":"R1"}}').__tag,
  "Err",
);
assert.equal(
  readApplication('{"ref":"R1","extra":null}').__tag,
  "Err",
);
const nullNote = readApplication('{"ref":"R1","note":null}');
assert.ok(isErr(nullNote));
assert.deepEqual(
  nullNote.content.content.sibling.map((e) => e.content.message),
  ["Not record", "null is not a string"],
);
const syntax = readApplication("{");
assert.ok(isErr(syntax));
assert.deepEqual(syntax.content.content.sibling, []);
```

The record check includes extra fields. An extra value of 7 passes and can be dropped on output, while an extra value of null fails before serialization. A null note also fails the record check in `asObj`, which examines the record’s values. By contrast, the incomplete JSON fails to parse and never reaches the field checks.

When the reference is missing, its field check fails. For later checks, `cast` uses the **original input**, so it can still discover the invalid note. A single failure can come back directly. For multiple failures, the parent error carries the reasons in `content.sibling`. A child error does not always carry a field path. For a form that displays errors beside controls, attach the field name to its caster's failure before collecting the errors.

This works for independent fields. A step that requires a previous conversion, or writes to storage, should run only after the entire record succeeds. [Sequencing asynchronous work](/concepts/async/)

## Locate the first failing record in a batch

Pass the single-record validator to `asVecOf` to check an array. Its message identifies the first failing element by index. The third record below is invalid too, but the reported position is 1, the second record. An import screen that needs to report every bad row in one pass must collect outcomes together with their row positions.

```ts
import assert from "node:assert/strict";
import { asVecOf, isErr } from "plgg";
import { asApplication } from "./application.ts";

const batch = asVecOf(asApplication);
const result = batch([
  { ref: "A" },
  { ref: "" },
  {},
]);
assert.ok(isErr(result));
assert.match(
  result.content.content.message,
  /index 1/,
);
assert.deepEqual(batch([]).content, []);
```
