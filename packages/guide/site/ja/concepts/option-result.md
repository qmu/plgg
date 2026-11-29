# Option と Result

plgg のドメインのコードには `null` も `undefined` も `throw` もありません。値が無いことは `Option<T>`、失敗は `Result<T, E>` で表します。

| 状況 | 使う型 | 中身 |
| --- | --- | --- |
| 値があるかもしれない | `Option<T>` | `Some<T>` または `None` |
| 成功か失敗のどちらか | `Result<T, E>` | `Ok<T>` または `Err<E>` |

どちらも `__tag` と `content` を持つただのデータです。

```plgg-flow
node World at 0 -150 label "外の世界の値"
node Opt at -150 -50 label "Option<T>：無いかも"
node Res at 150 -50 label "Result<T, E>：失敗するかも"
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

外から来た値は、無いかもしれないなら `Option`、失敗するかもしれないなら `Result` に入れます。どちらも二つの形のどちらかで、最後は両方の形を扱う関数で一つの値に戻します。

## Option

`fromNullable` で、`null` や `undefined` かもしれない値を `Option` に変えます。外の世界（`Map#get`、配列の要素、DOM）から値を読むときに使います。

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

// 値があるときだけ変換する
const withTax = (sku: string) =>
  pipe(
    priceOf(sku),
    mapOption((p: number) => Math.round(p * 1.1)),
  );
assert.deepEqual(withTax("pen"), some(132));
assert.deepEqual(withTax("cap"), none());

// Option を返す処理をつなぐ
const firstOf = (list: readonly string[]) =>
  fromNullable(list[0]);
assert.deepEqual(
  pipe(firstOf(["ink"]), chainOption(priceOf)),
  some(300),
);

// 既定値で取り出す
assert.equal(pipe(priceOf("cap"), getOr(0)), 0);

// 両方の場合を扱う
const label = matchOption(
  (): string => "在庫なし",
  (p: number): string => `${p} 円`,
);
assert.equal(label(priceOf("pen")), "120 円");
assert.equal(label(priceOf("cap")), "在庫なし");
```

## Result

失敗しうる関数は `ok(value)` か `err(reason)` を返します。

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

// 失敗の型を変える
const asMessage = mapErr((r: Reason) =>
  r === "empty" ? "入力してください" : "20 文字以内",
);
assert.equal(
  asMessage(slug("")).content,
  "入力してください",
);

// Result を返す処理をつなぐ：最初の失敗で止まる
const twice = (s: string) =>
  pipe(slug(s), chainResult(asTitle));
assert.equal(twice("a b").content, "a-b");

// 最後に一つの値にする
const view = matchResult(
  (r: Reason): string => "error: " + r,
  (t: string): string => "ok: " + t,
);
assert.equal(view(slug("x")), "ok: x");
```

## Option と Result を行き来する

| したいこと | 関数 |
| --- | --- |
| `Option` が空なら失敗にする | `okOr(reason)` |
| `Result` の失敗を捨てて `Option` にする | `toOption` |
| 例外を投げる関数を `Result` を返す関数にする | `tryCatch` |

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

`tryCatch` は、外のライブラリとの境目で一度だけ使います。ドメインのコードで `try`/`catch` は書きません。

## 次に読む

- [pipe・cast・proc](/concepts/composition/)
- [match](/concepts/match/)
