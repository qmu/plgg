# 型を先に定義する

plgg のコードは、型の定義から始めます。型を決めたら、その型の値を作る関数と、外から来た値をその型として検証する関数を用意します。

1. **型**：`type Email = Box<"Email", string>`
2. **ガード**：`isEmail(v): v is Email`
3. **キャスター**：`asEmail(v: unknown): Result<Email, InvalidError>`

値は必ず、名前の付いた関数を通して作ります。呼び出し側でオブジェクトのリテラルを組み立てることはしません。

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
Ref -> Map "条件を満たす"
Map -> Email "Ok"
Guard -> Email "見分ける"
Soft -> Err "文字列でない"
Ref -> Err "条件外"
```

図は下で作る `asEmail` の中身です。`asSoftStr`・`refine`・`mapResult` の三つを通った値だけが `Email` になり、途中で外れた値はすべて `Err` になります。ガードの `isEmail` は、すでに手元にある値が `Email` かどうかを見分けます。

## Box：名前の付いた値

`Box<TAG, CONTENT>` は、タグと中身の組です。中身が同じ `string` でも、タグが違えば別の型になります。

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
// const wrong: UserId = o; // 型エラー：OrderId は UserId ではない
```

値は `{ __tag, content }` という、ただのオブジェクトです。そのまま JSON にでき、構造化複製もできます。

## キャスター：unknown から型へ

キャスターは `unknown` を受け取り、`Result` を返す関数です。plgg には基本の型のキャスターが揃っています。

| キャスター | 成功する値 | 成功時の型 |
| --- | --- | --- |
| `asSoftStr` | 文字列（空でもよい） | `SoftStr`（`string`） |
| `asStr` | 空でない文字列 | `Str`（Box） |
| `asNum` | 有限の数 | `Num`（`number`） |
| `asInt` | 整数 | `Int`（`number`） |
| `asBool` | 真偽値 | `Bool` |
| `asTime` | 日時として読める値 | `Time`（`Date`） |
| `asObj` | オブジェクト | `Obj` |
| `asVecOf(f)` | 配列で、すべての要素が `f` を通るもの | `Vec<T>` |

自分の型のキャスターは、これらを組み合わせて作ります。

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

## オブジェクトを検証する

`cast` は値と検証の関数を受け取り、関数を順に適用します。`forProp` はプロパティを一つ検証し、`forOptionProp` は省略できるプロパティを `Option` として検証します。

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

失敗したときは、最初の一つで止まらず、すべてのプロパティの失敗が `sibling` に集まります。フォームのエラー表示にそのまま使えます。

省略できるプロパティに `null` が入っていると失敗します。plgg では「無い」を `null` ではなく、プロパティを省くことで表します。

## なぜ as を使わないのか

`value as User` と書けば型エラーは消えますが、値が本当に `User` かどうかは誰も確かめていません。plgg では、型を付けるのはキャスターだけです。キャスターを通った値だけが型を持つので、型が付いていれば検証済みだとわかります。

## 次に読む

- [Option と Result](/concepts/option-result/)
- [pipe・cast・proc](/concepts/composition/)
