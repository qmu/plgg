# plgg

plgg 本体です。`Option` と `Result`、値の検証（キャスター）、`pipe`・`cast`・`proc` による合成、網羅的な `match` を提供します。他の plgg パッケージはすべて、この上に作られています。依存するパッケージはありません。

## インストール

```sh
npm install plgg
```

```plgg-flow
node Unknown at -150 0 label "unknown"
node Caster at -150 100 label "キャスター asInt・asStr"
node Res at -150 200 label "Result<T, InvalidError>"
node Nullable at 150 0 label "null かもしれない値"
node FromNull at 150 100 label "fromNullable"
node Opt at 150 200 label "Option<T>"
node Compose at -200 300 label "pipe / cast / proc"
node Match at 0 300 label "match"
node Value at 220 300 label "一つの値"
Unknown -> Caster
Caster -> Res "検証"
Nullable -> FromNull
FromNull -> Opt
Res -> Compose step
Opt -> Compose step
Compose -> Match
Match -> Value "全ての形"
```

外から来た値は、左の列ではキャスターを通って `Result` に、右の列では `fromNullable` を通って `Option` になります。そのあとは `pipe` などでつなぎ、最後に `match` ですべての形を扱って一つの値に戻します。以下の節は、この図の上から順に並んでいます。

## 値の検証（キャスター）

キャスターは `unknown` を受け取り、`Result<T, InvalidError>` を返す関数です。外から来た値（リクエストの本文、設定ファイル、フォームの入力）は、まずキャスターに通します。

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

// 配列の要素をすべて検証する
assert.deepEqual(asVecOf(asInt)([1, 2]).content, [
  1, 2,
]);
assert.ok(isErr(asVecOf(asInt)([1, "2"])));
```

`asStr` は空でない文字列を受け付け、`Str`（`Box<"Str", string>`）を返します。空の文字列も許すときは `asSoftStr` を使います。

オブジェクトは `cast` と `forProp`・`forOptionProp` で検証します。失敗はプロパティごとに集まります。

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

自分の型のキャスターの作り方は「[型を先に定義する](/concepts/types/)」で説明しています。

## Option

値が無いかもしれないことは `Option<T>` で表します。`null` や `undefined` は、境目で `fromNullable` を使って `Option` に変えます。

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

// 空なら失敗にする
const required = pipe(
  countOf("ink"),
  okOr("ink is not stocked"),
);
assert.ok(required.isErr());
assert.equal(required.content, "ink is not stocked");
```

## Result

失敗しうる処理は `ok(value)` か `err(reason)` を返します。`throw` は使いません。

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

// 失敗の型を変える・失敗を捨てる
assert.equal(
  pipe(
    check("80"),
    mapErr((e: string) => e.length),
  ).content,
  15,
);
assert.ok(isNone(toOption(check("80"))));

// 例外を投げる関数を Result にする
const parse = tryCatch((s: string): unknown =>
  JSON.parse(s),
);
assert.ok(parse("[1]").isOk());
assert.ok(parse("[").isErr());
```

## pipe・cast・proc

`pipe` は値を関数に順に通します。`cast` は `Result` を返す関数を順に適用し、最初の失敗で止まります。`proc` はそれに加えて `Promise` も待ちます。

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

詳しくは「[pipe・cast・proc](/concepts/composition/)」と「[非同期処理](/concepts/async/)」を読んでください。

## match

`Box` の和は `match` で分岐します。扱っていない種類があると、コンパイルが通りません。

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

// 中身の一部で分岐し、残りは otherwise でまとめる
const isFree = (p: Payment): boolean =>
  match(p)(
    [paid$({ amount: 0 }), () => true],
    [otherwise, () => false],
  );
assert.equal(isFree(paid({ amount: 0 })), true);
assert.equal(isFree(paid({ amount: 1 })), false);
```

`Option` と `Result` も `Box` なので、`some$`・`none$`・`ok$`・`err$` で分岐できます。詳しくは「[match](/concepts/match/)」を読んでください。

## JSON

`decodeJson` と `encodeJson` は、例外を投げる `JSON.parse`・`JSON.stringify` を `Result` にしたものです。読んだ値は `unknown` なので、続けてキャスターに通します。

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

// Option を含む値を JSON にできる形にし、元に戻す
const ready = toJsonReady({ note: some("hi") });
const back = fromJsonReady(
  JSON.parse(JSON.stringify(ready)),
);
assert.deepEqual(back, { note: some("hi") });
```

## エラー

plgg の失敗の値は、どれも `Box` です。検証の失敗は `InvalidError`、予期しない例外は `Defect` になります。`matchPlggError` で種類ごとに扱えます。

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

// tryCatch が捕まえた例外は Defect になる
const boom = tryCatch((s: string): number => {
  throw new Error(s);
})("boom");
assert.ok(boom.isErr());
assert.equal(boom.content.__tag, "Defect");
```

エラーを人が読める形で表示するときは `printPlggError(error)` を使います。`InvalidError` の `sibling` も含めて、標準エラー出力に書き出します。

## 主な API

### 合成

| 名前 | 説明 |
| --- | --- |
| `pipe(x, f, g, …)` | 値を関数に順に通す |
| `flow(f, g, …)` | 関数をつないだ関数を作る |
| `cast(x, f, g, …)` | `Result` を返す関数を順に適用し、失敗で止まる |
| `proc(x, f, g, …)` | 値・`Result`・`Promise` を返す関数を順に適用し、失敗で止まる |
| `match(x)(…)` | タグやリテラルで網羅的に分岐する |
| `tryCatch(f)` | 例外を投げる関数を、`Result` を返す関数にする |

### Option の関数

| 名前 | 説明 |
| --- | --- |
| `some(x)`・`none()` | `Option` を作る |
| `fromNullable(x)` | `null`/`undefined` を `None` に、それ以外を `Some` にする |
| `isSome`・`isNone` | どちらかを調べる |
| `mapOption(f)`・`chainOption(f)` | 値があるときだけ変換する・つなぐ |
| `matchOption(onNone, onSome)` | 両方の場合を扱う |
| `getOr(fallback)` | 空なら既定値を使う |
| `okOr(error)` | 空なら `Err` にする |

### Result の関数

| 名前 | 説明 |
| --- | --- |
| `ok(x)`・`err(e)` | `Result` を作る |
| `isOk`・`isErr` | どちらかを調べる |
| `mapResult(f)`・`mapErr(f)` | 成功の値・失敗の値を変換する |
| `chainResult(f)` | 成功したときだけ次の処理をつなぐ |
| `matchResult(onErr, onOk)` | 両方の場合を扱う |
| `toOption` | 失敗を捨てて `Option` にする |

### キャスター

| 名前 | 成功時の型 |
| --- | --- |
| `asSoftStr`・`asStr` | `string`・空でない文字列の `Str` |
| `asNum`・`asInt`・`asFloat`・`asBigInt` | 数 |
| `asBool` | 真偽値 |
| `asTime` | `Date` |
| `asBin` | バイト列 |
| `asAlphabet`・`asAlphanumeric`・`asCamelCase`・`asKebabCase`・`asSnakeCase`・`asPascalCase` | 決まった形の文字列 |
| `asObj`・`asDictOf(f)` | オブジェクト・値がすべて `f` を通る辞書 |
| `asVec`・`asVecOf(f)` | 配列・要素がすべて `f` を通る配列 |
| `forProp(key, f)`・`forOptionProp(key, f)` | プロパティを一つ検証する |
| `refine(pred, message)` | 条件を満たさなければ失敗にする |

### Box とタグ

| 名前 | 説明 |
| --- | --- |
| `box(tag)(content)` | `Box` を作る |
| `unbox(b)` | `Box` の中身を取り出す |
| `pattern(tag)(partial?)` | `match` で使うパターンを作る |
| `otherwise` | `match` で残りすべてに一致する |
| `some$`・`none$`・`ok$`・`err$` | `Option`・`Result` のパターン |
| `hasTag`・`isBoxWithTag` | タグを調べる |

### JSON の関数

| 名前 | 説明 |
| --- | --- |
| `decodeJson(text)` | JSON を読み、`Result<unknown, InvalidError>` を返す |
| `encodeJson(value)` | JSON の文字列にし、`Result<string, InvalidError>` を返す |
| `toJsonReady`・`fromJsonReady` | `Option` や `Date` を含む値を、JSON にできる形と相互に変換する |

### エラーの型と関数

| 名前 | 説明 |
| --- | --- |
| `InvalidError`・`invalidError({ message, sibling? })` | 検証の失敗。失敗の一覧を `sibling` に持つ |
| `Defect`・`defect(message, cause?)` | 予期しない失敗。`tryCatch` が捕まえた例外など |
| `PlggError`・`matchPlggError(handlers)` | plgg のエラーの和と、その分岐 |
| `printPlggError`・`plggErrorMessage` | エラーを読める文字列にする |

## 関連

- [型を先に定義する](/concepts/types/)
- [Option と Result](/concepts/option-result/)
- [pipe・cast・proc](/concepts/composition/)
- [match](/concepts/match/)
- [plgg-parser](/packages/plgg-parser/)
- [plgg-test](/packages/plgg-test/)
