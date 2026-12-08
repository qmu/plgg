# plgg

plgg のコアパッケージです。`Option` と `Result`、キャスターによる値の検証、`pipe`・`cast`・`proc` による関数合成、網羅的なパターンマッチを行う `match` を提供します。他のすべての plgg パッケージはこの上に構築されており、外部パッケージへの依存はありません。

## インストール

```sh
npm install plgg
```

```plgg-flow
node Unknown at -180 0 label "unknown"
node Caster at -180 72 label "キャスター asInt・asStr"
node Res at -180 165 label "Result<T, InvalidError>"
node Nullable at 60 0 label "null になりうる値"
node FromNull at 60 72 label "fromNullable"
node Opt at 60 165 label "Option<T>"
node Compose at 60 237 label "pipe / cast / proc"
node Match at 244 237 label "match"
node Value at 244 341 label "1 つの値"
Unknown -> Caster
Caster -> Res "検証"
Nullable -> FromNull
FromNull -> Opt
Res -> Compose step
Opt -> Compose
Compose -> Match
Match -> Value "全ケースを処理"
```

外部からの入力のうち、`unknown` の値はキャスターを通して `Result` に、`null` や `undefined` になりうる値は `fromNullable` を通して `Option` に変換します。そのあとは `pipe`・`cast`・`proc` で処理をつなぎ、最後に `match` ですべてのケースを網羅して 1 つの値に取り出します。以下の各節はこの流れに沿って並んでいます。

## 値の検証（キャスター）

キャスターは `unknown` を受け取り、`Result<T, InvalidError>` を返す検証関数です。外部からの入力（HTTP リクエストボディ、設定ファイル、フォーム入力など）は、最初にキャスターへ通します。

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

`asStr` は空でない文字列だけを受け付け、`Str`（`Box<"Str", string>`）を返します。空文字列も許容する場合は `asSoftStr` を使います。

オブジェクトは `cast` と `forProp`・`forOptionProp` で検証します。失敗はプロパティごとにすべて集約されます。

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

独自の型のキャスターを作る手順は「[型を先に定義する](/concepts/types/)」を参照してください。

## Option

値の不在（値がない場合があること）は `Option<T>` で表します。`null` や `undefined` は、外部との境界で `fromNullable` を使って `Option` に変換します。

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

// 値がない場合は Err に変換する
const required = pipe(
  countOf("ink"),
  okOr("ink is not stocked"),
);
assert.ok(required.isErr());
assert.equal(required.content, "ink is not stocked");
```

## Result

失敗しうる処理は `ok(value)` または `err(reason)` を返します。`throw` は使いません。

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

// 失敗の型を変換する・エラー情報を捨てて Option にする
assert.equal(
  pipe(
    check("80"),
    mapErr((e: string) => e.length),
  ).content,
  15,
);
assert.ok(isNone(toOption(check("80"))));

// 例外を投げる関数を Result に包む
const parse = tryCatch((s: string): unknown =>
  JSON.parse(s),
);
assert.ok(parse("[1]").isOk());
assert.ok(parse("[").isErr());
```

## pipe・cast・proc

`pipe` は値を関数へ順に通します。`cast` は `Result` を返す関数を順に適用し、最初の失敗で停止します。`proc` はそれに加えて `Promise` の完了も待機します。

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

詳細は「[pipe・cast・proc](/concepts/composition/)」と「[非同期処理](/concepts/async/)」を参照してください。

## match

`Box` のユニオン型は `match` で分岐します。未処理の種類があるとコンパイルエラーになります。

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

`Option` と `Result` も `Box` であるため、`some$`・`none$`・`ok$`・`err$` で分岐できます。詳細は「[match](/concepts/match/)」を参照してください。

## JSON

`decodeJson` と `encodeJson` は、例外を投げる `JSON.parse`・`JSON.stringify` を `Result` を返す関数にしたものです。デコードした値の型は `unknown` になるため、続けてキャスターに通します。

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

// Option を含む値を JSON シリアライズ可能な形に変換し、元に戻す
const ready = toJsonReady({ note: some("hi") });
const back = fromJsonReady(
  JSON.parse(JSON.stringify(ready)),
);
assert.deepEqual(back, { note: some("hi") });
```

## エラー

plgg のエラー値はすべて `Box` です。検証の失敗は `InvalidError`、予期しない例外は `Defect` で表され、`matchPlggError` で種類ごとに分岐できます。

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

// tryCatch が捕捉した例外は Defect になる
const boom = tryCatch((s: string): number => {
  throw new Error(s);
})("boom");
assert.ok(boom.isErr());
assert.equal(boom.content.__tag, "Defect");
```

エラーを人間が読める形式で出力するときは `printPlggError(error)` を使います。`InvalidError` の `sibling` も含めて標準エラー出力に書き出します。

## 主な API

### 合成

| 名前 | 説明 |
| --- | --- |
| `pipe(x, f, g, …)` | 値を関数に順に通す |
| `flow(f, g, …)` | 関数をつないだ新しい関数を作る |
| `cast(x, f, g, …)` | `Result` を返す関数を順に適用し、最初の失敗で停止する |
| `proc(x, f, g, …)` | 値・`Result`・`Promise` を返す関数を順に適用し、最初の失敗で停止する |
| `match(x)(…)` | タグや部分値で網羅的に分岐する |
| `tryCatch(f)` | 例外を投げる関数を、`Result` を返す関数に包む |

### Option の関数

| 名前 | 説明 |
| --- | --- |
| `some(x)`・`none()` | `Option` を生成する |
| `fromNullable(x)` | `null` / `undefined` を `None` に、それ以外を `Some` に変換する |
| `isSome`・`isNone` | バリアントを判定する型ガード |
| `mapOption(f)`・`chainOption(f)` | 値があるときだけ変換する・`Option` を返す処理をつなぐ |
| `matchOption(onNone, onSome)` | 両方のケースを処理する |
| `getOr(fallback)` | `None` のとき既定値を取り出す |
| `okOr(error)` | `None` を `Err` に変換する |

### Result の関数

| 名前 | 説明 |
| --- | --- |
| `ok(x)`・`err(e)` | `Result` を生成する |
| `isOk`・`isErr` | バリアントを判定する型ガード |
| `mapResult(f)`・`mapErr(f)` | `Ok` の値・`Err` の値を変換する |
| `chainResult(f)` | 成功したときだけ次の `Result` を返す処理をつなぐ |
| `matchResult(onErr, onOk)` | 両方のケースを処理する |
| `toOption` | エラー情報を捨てて `Option` に変換する |

### キャスター

| 名前 | 成功時の型 |
| --- | --- |
| `asSoftStr`・`asStr` | `string`・空でない文字列の `Str` |
| `asNum`・`asInt`・`asFloat`・`asBigInt` | 数値型 |
| `asBool` | 真偽値 |
| `asTime` | `Date` |
| `asBin` | バイト列（`Uint8Array`） |
| `asAlphabet`・`asAlphanumeric`・`asCamelCase`・`asKebabCase`・`asSnakeCase`・`asPascalCase` | 形式を制限した文字列 |
| `asObj`・`asDictOf(f)` | オブジェクト・すべての値が `f` を通過する辞書 |
| `asVec`・`asVecOf(f)` | 配列・すべての要素が `f` を通過する配列 |
| `forProp(key, f)`・`forOptionProp(key, f)` | オブジェクトのプロパティを 1 つ検証する |
| `refine(pred, message)` | 条件を満たさない値を `InvalidError` にする |

### Box とタグ

| 名前 | 説明 |
| --- | --- |
| `box(tag)(content)` | `Box` を生成する |
| `unbox(b)` | `Box` の中身を取り出す |
| `pattern(tag)(partial?)` | `match` で使うパターンを作る |
| `otherwise` | `match` で残りのすべてのケースに一致するワイルドカード |
| `some$`・`none$`・`ok$`・`err$` | `Option`・`Result` 用のパターン |
| `hasTag`・`isBoxWithTag` | タグの一致を判定する |

### JSON の関数

| 名前 | 説明 |
| --- | --- |
| `decodeJson(text)` | JSON 文字列を解析し、`Result<unknown, InvalidError>` を返す |
| `encodeJson(value)` | 値を JSON 文字列に変換し、`Result<string, InvalidError>` を返す |
| `toJsonReady`・`fromJsonReady` | `Option` や `Date` を含む値と JSON シリアライズ可能な形式を相互に変換する |

### エラーの型と関数

| 名前 | 説明 |
| --- | --- |
| `InvalidError`・`invalidError({ message, sibling? })` | 検証エラー（複数の失敗を `sibling` に保持） |
| `Defect`・`defect(message, cause?)` | 予期しない例外（`tryCatch` が捕捉したエラーなど） |
| `PlggError`・`matchPlggError(handlers)` | plgg 標準エラーのユニオン型とその分岐関数 |
| `printPlggError`・`plggErrorMessage` | エラーの出力とメッセージ文字列の取得 |

## 関連

- [型を先に定義する](/concepts/types/)
- [Option と Result](/concepts/option-result/)
- [pipe・cast・proc](/concepts/composition/)
- [match](/concepts/match/)
- [plgg-parser](/packages/plgg-parser/)
- [plgg-test](/packages/plgg-test/)
