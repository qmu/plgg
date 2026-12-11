# match

複数の種類のうちいずれかをとる値は、`Box` のユニオン型で表します。分岐には `match` を使います。未処理の種類があるとコンパイルが通りません。

```plgg-flow
node M at -216 0 label "match(s: Shape)"
node PC at -32 -90 label "circle$()"
node PR at -32 0 label "rect$()"
node PT at -32 90 label "Triangle"
node HC at 120 -90 label "π × r²"
node HR at 120 0 label "w × h"
node TE at 120 90 label "型エラー"
node Num at 256 -45 label "number"
M -> PC
M -> PR
M -> PT
PC -> HC
PR -> HR
PT -> TE
HC -> Num
HR -> Num
```

以下で定義する `area` の分岐です。`match` は `__tag` を見て分岐先を選び、各分岐の関数はすべて同じ型の値を返します。ユニオン型にまだ分岐を書いていない種類が追加されると、実行する前にコンパイラーが型エラーで検出します。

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

`Shape` に `Box<"Triangle", …>` を追加すると、`area` の `match` がコンパイルエラーになるため、修正すべき箇所を漏れなく把握できます。

命名規約として、`circle` は値を作るコンストラクター、末尾に `$` を付けた `circle$` は `match` で使うパターンを表します。

## 中身の値で分岐する・残りをまとめる

パターンに `content` の部分オブジェクトを渡すと、その値に一致するときだけ分岐が選ばれます。`otherwise` は残りのすべてのケースに一致します。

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

`Option` と `Result` も `Box` のユニオン型であるため、`some$`・`none$`・`ok$`・`err$` のパターンで分岐できます。2 つのケースを処理するだけなら、`matchOption` や `matchResult` の方が簡潔に書けます。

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
