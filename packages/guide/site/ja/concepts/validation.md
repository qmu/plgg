# JSON の入力検証

JSON をパースできても、受け付けられる申請かどうかはまだ分かりません。座席の申し込みなら、申請番号は必須、連絡用のメモは任意と決められます。ここでは番号を空でない文字列、メモを空文字でもよい文字列として読みます。構文を読む処理と、業務上の条件を調べる処理を分けると、フォームから直接受け取ったオブジェクトにも後者を使えます。

## 必須項目と任意項目を読む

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

`chainResult` は構文が正しいときだけ `asApplication` を呼びます。`asObj` を通した後に `forProp` が番号を検証し、成功したら番号を `Str` に置き換えます。型に `ref: Str` と書けるのはこの変換があるからです。`asStr` は、すでに `Str` の形をしたオブジェクトも受け付けます。JSON の番号欄にその形を送られても受理しないよう、`readReference` は先に `asSoftStr` で文字列かどうかを調べます。次の `asStr` が空文字をはじき、検証した文字列を包みます。

メモのキーがなければ `None`、空文字なら `Some("")` です。`null` を送った場合はキーがあるので値の検証に進み、文字列の条件で失敗します。送信用の `toWire` でもこの違いを保ちます。返す項目を明示すると、入力に余分な項目があってもそのまま送り返すことはありません。`forProp` 自体は他の項目を残します。

## 一度の送信で二つの不備を返す

次の例を `application.ts` と同じディレクトリに `check-input.ts` として保存し、`node check-input.ts` を実行します。番号とメモがどちらも不正な入力を一つ用意すると、失敗を一件ずつ返す検証に変わってしまった場合にも気づけます。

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

余分な項目も `asObj` の検査対象です。たとえば `extra: 7` は書き戻すときに省けますが、`extra: null` はその前に失敗します。メモが `null` だと、項目の検査に加えて、オブジェクトの各値を検査する `asObj` でも失敗します。一方、閉じ括弧がない JSON は構文の段階で止まり、項目の検査には進みません。

番号がないと最初の項目で失敗します。それでも `cast` は後の検証に**元の入力**を渡すので、メモの誤りも見つかります。一件だけ失敗した場合は、そのエラーがそのまま返ることがあります。複数なら親の `content.sibling` に個々の理由が入ります。項目名が常に自動で付くわけではありません。欄ごとに文言を表示するフォームでは、各項目を検査する関数で、その項目名とメッセージを対応付けてから集めます。

この動作は独立した項目を調べるのに適しています。一つ前で変換した値が絶対に必要な処理や、失敗後に実行したくない保存処理は、検証が成功してから呼びます。[非同期処理の順序と失敗](/concepts/async/)

## 一括入力の何件目で失敗したか

一件分の検証を配列にも使えます。`asVecOf` に `asApplication` を渡すと、失敗した最初の要素の位置がメッセージに入ります。下の入力では三件目も不正ですが、報告される位置は二件目を示す 1 です。すべての行の修正箇所を一度に返したい取り込み処理なら、各行の結果と位置を集める必要があります。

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
