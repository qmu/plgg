# JSON で受け取った申請を検証する

座席の申し込みには申請番号が必要で、連絡用のメモは省略できるとします。JSON として正しく読めても、申請番号が抜けていれば受け付けられません。この例で番号として受け付けるのは空でない文字列です。メモを付ける場合も文字列で送りますが、こちらは空文字でも構いません。JSON を読み取る関数と申請の各項目を調べる関数を分けておくと、フォームから直接オブジェクトを受け取ったときにも同じ条件で調べられます。

## 必須の申請番号と省略できるメモを読み取る

`readApplication` は、受け取った本文を `decodeJson` で読み取ります。JSON の構文が正しければ、`chainResult` が読み取った値を `asApplication` に渡します。手元にすでにオブジェクトがある場合は、`asApplication` を直接呼べます。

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

入力が `asObj` の検査を通ると、`forProp` が `ref` の値を `readReference` に渡します。番号として使えれば、`forProp` は元の文字列を検証済みの `Str` に置き換えます。このため、戻り値の型には `ref: Str` と書けます。

ここで `asStr` だけを使うと、普通の文字列のほかに、すでに `Str` の形をしたオブジェクトも受け付けてしまいます。JSON の番号欄には文字列だけを許したいので、`readReference` はまず `asSoftStr` で文字列かどうかを確かめます。次に `asStr` が空文字をはじき、条件を満たした文字列を `Str` に包みます。

メモは `note` を省けば `None`、空文字を送れば `Some("")` になります。`note` に `null` を指定するとキーは存在するので、メモの値を調べる関数が呼ばれます。`null` は文字列ではないため、ここでエラーになります。送り返すときも `toWire` はこの違いを保ち、`None` なら `note` を省き、`Some("")` なら `note` に空文字を入れて返します。`forProp` は入力に含まれる他の項目を残すので、`toWire` では送り返す項目を一つずつ指定しています。

## 申請番号とメモの不備を一度に返す

次のコードを `application.ts` と同じディレクトリに `check-input.ts` として保存し、`node check-input.ts` を実行してください。番号を省き、メモに数値を入れた申請を一件渡して、両方の理由が返るかを確かめます。このテストがあれば、あとで処理を変えて最初のエラーしか返らなくなっても気づけます。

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

`asObj` は申請番号とメモ以外の項目も調べます。たとえば余分な `extra` の値が `7` なら、検証を通ったあとで `toWire` がその項目を省きます。`extra` が `null` なら、書き戻す前に `asObj` で失敗します。メモが `null` の場合は、オブジェクト内の値を調べる `asObj` と、メモが文字列かを調べる関数の両方がエラーを返します。閉じ括弧が足りない場合は JSON 自体を読めないので、申請の項目を調べるところまで進みません。

番号が抜けていてもメモの誤りを見つけられるのは、`cast` が途中で失敗すると、残りの関数に**元の入力**を渡すからです。エラーが一件なら、そのエラーがそのまま返ることがあります。複数あれば、個々のエラーは親のエラーの `content.sibling` に並びます。たとえば `17 is not a string` というメッセージだけでは、どの欄に入力した数値なのかは分かりません。フォームの各欄にエラーを表示したいときは、その欄の値を調べる関数でエラーに欄名を付けてから集めます。

番号とメモのように別々に確かめられる項目には、この調べ方が向いています。一つ前の関数が変換した値を使う処理や、不正な申請では実行したくない保存処理は、申請全体の検証を通ってから呼びます。[入力を検証してから保存する例](/concepts/async/)では、実際に書き込みが始まるタイミングを確かめます。

## まとめて受け取った申請の何件目で失敗したかを調べる

一件の申請を検証する `asApplication` を `asVecOf` に渡すと、同じ条件で配列を調べられます。メッセージに入るのは、最初に失敗した要素の位置です。次の例では二件目の番号が空で、三件目にも番号がありません。配列の位置は 0 から数えるので、返るメッセージは二件目を指す `index 1` です。一括取り込みで直すべき行をすべて一度に知らせたい場合は、各行を検証し、その結果と行の位置を一緒に集めます。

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
