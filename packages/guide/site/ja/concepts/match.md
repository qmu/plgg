# match

いくつかの種類のどれかである値は、`Box` の和で表します。分岐には `match` を使います。扱っていない種類があると、コンパイルが通りません。

```plgg-flow
node Val at -200 -150 label "s: Shape"
node M at 0 -150 label "match(s)"
node PC at -200 -50 label "circle$()"
node PR at 0 -50 label "rect$()"
node PT at 200 -50 label "Triangle（腕なし）"
node HC at -200 50 label "π × r²"
node HR at 0 50 label "w × h"
node TE at 200 50 label "型エラー"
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

図は下の `area` の分岐です。`match` は `__tag` で腕を選び、腕ごとの関数が同じ型の値を返します。腕の無い種類が和に加わると、実行する前にコンパイラが止めます。

## 種類ごとに分岐する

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

`Shape` に `Box<"Triangle", …>` を加えると、`area` の `match` が型エラーになります。どこを直せばよいかを、コンパイラが教えてくれます。

命名の決まりとして、`circle` は値を作る関数、`circle$` は `match` で使うパターンです。

## 中身で分岐する・残りをまとめる

パターンに中身の一部を渡すと、その値のときだけ一致します。`otherwise` は残りすべてに一致します。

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
    [status$({ code: 200 }), () => "成功"],
    [status$({ code: 404 }), () => "見つからない"],
    [otherwise, () => "その他"],
  );

assert.equal(
  describe(status({ code: 404, text: "Not Found" })),
  "見つからない",
);
assert.equal(
  describe(status({ code: 500, text: "Error" })),
  "その他",
);
```

## Option と Result を match で扱う

`Option` と `Result` も `Box` なので、`some$`・`none$`・`ok$`・`err$` で分岐できます。二つの場合しかないときは、`matchOption` と `matchResult` の方が短く書けます。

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

## 次に読む

- [非同期処理](/concepts/async/)
