# match

A value that is one of several kinds is a union of `Box` values, and you branch on it with `match`. If a kind is not handled, the code does not compile.

```plgg-flow
node Val at -200 -150 label "s: Shape"
node M at 0 -150 label "match(s)"
node PC at -200 -50 label "circle$()"
node PR at 0 -50 label "rect$()"
node PT at 200 -50 label "Triangle (no arm)"
node HC at -200 50 label "π × r²"
node HR at 0 50 label "w × h"
node TE at 200 50 label "type error"
node Num at -100 150 label "number"
Val -> M
M -> PC "Circle"
M -> PR "Rect"
M -> PT "Triangle"
PC -> HC
PR -> HR
PT -> TE
HC -> Num
HR -> Num
```

The figure is how `area` below branches. `match` picks an arm by `__tag`, and each arm returns a value of the same type. When a kind with no arm joins the union, the compiler stops you before anything runs.

## Branching on the kind

```ts
import assert from "node:assert/strict";
import { box, match, pattern, type Box } from "plgg";

type Circle = Box<"Circle", { r: number }>;
type Rect = Box<"Rect", { w: number; h: number }>;
type Shape = Circle | Rect;

const circle = box("Circle");
const rect = box("Rect");
const circle$ = pattern("Circle");
const rect$ = pattern("Rect");

const area = (s: Shape): number =>
  match(s)(
    [circle$(), (c: Circle) => Math.PI * c.content.r ** 2],
    [rect$(), (r: Rect) => r.content.w * r.content.h],
  );

assert.equal(area(rect({ w: 2, h: 3 })), 6);
assert.equal(
  Math.round(area(circle({ r: 1 })) * 100),
  314,
);
```

Add `Box<"Triangle", …>` to `Shape` and the `match` in `area` becomes a type error. The compiler shows you what to fix.

By convention, `circle` builds a value and `circle$` is its pattern for `match`.

## Matching on content, and the rest

Give a pattern part of the content and it matches only those values. `otherwise` matches everything left.

```ts
import assert from "node:assert/strict";
import { box, match, otherwise, pattern, type Box } from "plgg";

type Status = Box<
  "Status",
  { code: number; text: string }
>;
const status = box("Status");
const status$ = pattern("Status");

const describe = (s: Status): string =>
  match(s)(
    [status$({ code: 200 }), () => "OK"],
    [status$({ code: 404 }), () => "Not found"],
    [otherwise, () => "Other"],
  );

assert.equal(
  describe(status({ code: 404, text: "Not Found" })),
  "Not found",
);
assert.equal(
  describe(status({ code: 500, text: "Error" })),
  "Other",
);
```

## Option and Result with match

`Option` and `Result` are boxes too, so `some$`, `none$`, `ok$` and `err$` work in `match`. With only two cases, `matchOption` and `matchResult` are shorter.

```ts
import assert from "node:assert/strict";
import { err, err$, match, ok, ok$, type Result } from "plgg";

const show = (r: Result<number, string>): string =>
  match(r)(
    [ok$(), () => "ok"],
    [err$(), () => "err"],
  );

assert.equal(show(ok(1)), "ok");
assert.equal(show(err("x")), "err");
```

## Next

- [Asynchronous code](/concepts/async/)
