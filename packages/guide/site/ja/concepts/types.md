# 型を先に定義する

plgg のコードは、型の定義から始めます。型を決めたら、その型の値を作るコンストラクターと、外部からの入力をその型として検証するキャスターを用意します。

1. **型**：`type Email = Box<"Email", string>`
2. **型ガード**：`isEmail(v): v is Email`
3. **キャスター（検証関数）**：`asEmail(v: unknown): Result<Email, InvalidError>`

値は必ず名前付きの関数を通して生成し、呼び出し側でオブジェクトリテラルを直接組み立てることはしません。

```plgg-flow
node Guard at -270 360 label "isEmail"
node Unk at -18 0 label "unknown"
node Soft at -18 90 label "asSoftStr"
node Ref at -18 180 label "refine"
node Map at -18 270 label "mapResult(box)"
node Email at -18 360 label "Box<\"Email\", string>"
node Err at 230 90 label "Err<InvalidError>"
Unk -> Soft
Soft -> Ref "string"
Ref -> Map
Map -> Email "Ok"
Guard -> Email "判定"
Soft -> Err
Ref -> Err
```

以下で実装する `asEmail` の処理の流れです。`asSoftStr`・`refine`・`mapResult` の 3 段階をすべて通過した値だけが `Email` になり、途中で条件を満たさなかった値はすべて `Err<InvalidError>` になります。型ガード `isEmail` は、手元にある値がすでに `Email` かどうかを判定します。

## Box：名前付きの値

`Box<TAG, CONTENT>` は、タグと中身のペアです。中身が同じ `string` でも、タグが異なれば別の型として区別されます。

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

実体は `{ __tag, content }` というプレーンなオブジェクトです。そのまま JSON にシリアライズでき、`structuredClone`（構造化クローン）にも対応しています。

## キャスター：unknown から型へ

キャスターは `unknown` を受け取り、`Result` を返す検証関数です。plgg には基本型のキャスターが一通り用意されています。

| キャスター | 受け付ける値 | 成功時の型 |
| --- | --- | --- |
| `asSoftStr` | 文字列（空文字を含む） | `SoftStr`（`string`） |
| `asStr` | 空でない文字列 | `Str`（`Box`） |
| `asNum` | 有限の数値 | `Num`（`number`） |
| `asInt` | 整数 | `Int`（`number`） |
| `asBool` | 真偽値 | `Bool` |
| `asTime` | 日時として解釈できる値 | `Time`（`Date`） |
| `asObj` | プレーンオブジェクト | `Obj` |
| `asVecOf(f)` | すべての要素が `f` を通過する配列 | `Vec<T>` |

独自の型のキャスターは、これらを組み合わせて定義します。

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

`cast` は値とキャスターを受け取り、順に適用します。`forProp` は必須プロパティを 1 つ検証し、`forOptionProp` は省略可能なプロパティを `Option` として検証します。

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

検証に失敗したときは最初の 1 件で止まらず、すべてのプロパティの失敗が `sibling` に集約されます。フォームのバリデーション結果の表示にもそのまま利用できます。

なお、省略可能なプロパティに `null` が入っていると検証は失敗します。plgg では JSON 上の値の不在を `null` ではなく、プロパティ自体の省略で表します。

## なぜ as を使わないのか

TypeScript の `value as User` で型エラーを抑え込んでも、実行時の値が本当に `User` の条件を満たしている保証はありません。plgg では、型を付与する手段をキャスターだけに限定しています。キャスターを通過した値だけがその型を持つため、型が付いていれば検証済みであることが保証されます。

## 次に読む

- [Option と Result](/concepts/option-result/)
- [pipe・cast・proc](/concepts/composition/)
