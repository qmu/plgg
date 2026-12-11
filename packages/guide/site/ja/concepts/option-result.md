# Option と Result

plgg のドメインコードでは `null`・`undefined`・`throw` を使いません。値の不在は `Option<T>`、処理の失敗は `Result<T, E>` で表します。

| 状況 | 使用する型 | バリアント |
| --- | --- | --- |
| 値がない場合がある | `Option<T>` | `Some<T>` または `None` |
| 成功と失敗のどちらかになる | `Result<T, E>` | `Ok<T>` または `Err<E>` |

どちらも `__tag` と `content` を持つプレーンなデータです。

```plgg-flow
node World at -232 0 label "外部からの入力"
node Opt at -72 -80 label "Option<T>"
node Res at -72 80 label "Result<T, E>"
node Some at 96 -120 label "Some<T>"
node None at 96 -40 label "None"
node Ok at 96 40 label "Ok<T>"
node Err at 96 120 label "Err<E>"
node Fold at 232 0 label "match"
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

外部からの入力は、値がない可能性があるなら `Option` に、失敗する可能性があるなら `Result` に変換します。どちらも 2 種類のバリアントを持ち、最後は両方のケースを処理する関数で 1 つの値に取り出します。

## Option

`fromNullable` は、`null` や `undefined` になりうる値を `Option` に変換します。外部 API や標準データ構造（`Map#get`、配列の要素アクセス、DOM API など）から値を取り出す境界で使います。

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

// 既定値を使って取り出す
assert.equal(pipe(priceOf("cap"), getOr(0)), 0);

// 両方のケースを処理する
const label = matchOption(
  (): string => "在庫なし",
  (p: number): string => `${p} 円`,
);
assert.equal(label(priceOf("pen")), "120 円");
assert.equal(label(priceOf("cap")), "在庫なし");
```

## Result

失敗しうる関数は `ok(value)` または `err(reason)` を返します。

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

// 失敗の型を変換する
const asMessage = mapErr((r: Reason) =>
  r === "empty" ? "入力してください" : "20 文字以内",
);
assert.equal(
  asMessage(slug("")).content,
  "入力してください",
);

// Result を返す処理をつなぐ（最初の失敗で停止）
const twice = (s: string) =>
  pipe(slug(s), chainResult(asTitle));
assert.equal(twice("a b").content, "a-b");

// 最後に 1 つの値にまとめる
const view = matchResult(
  (r: Reason): string => "error: " + r,
  (t: string): string => "ok: " + t,
);
assert.equal(view(slug("x")), "ok: x");
```

## Option と Result の相互変換

| 目的 | 関数 |
| --- | --- |
| `Option` が `None` のとき `Err` に変換する | `okOr(reason)` |
| `Result` のエラー情報を捨てて `Option` に変換する | `toOption` |
| 例外を投げる関数を `Result` を返す関数に包む | `tryCatch` |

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

`tryCatch` は、外部ライブラリとの境界で 1 度だけ使います。ドメインコードの中では `try`/`catch` を書きません。

## 次に読む

- [pipe・cast・proc](/concepts/composition/)
- [match](/concepts/match/)
