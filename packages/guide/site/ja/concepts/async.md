# 非同期処理の順序と失敗

入力を検証してから保存する処理では、保存を始める時点が重要です。検証と保存の Promise を両方先に作ってしまうと、検証に失敗しても書き込みはもう始まっています。`proc` には、これから実行する処理を関数として渡せます。各段の完了を待ち、`Ok` ならその中身を次に渡します。`Err` が返ると残りの関数を呼びません。

## 書き込みの回数で確認する

外部ストレージの書き込みを関数として受け取るようにします。テスト用の書き込み関数は、呼ばれるたびに名前を配列に追加します。

```ts
import assert from "node:assert/strict";
import {
  asStr,
  isErr,
  isOk,
  proc,
  tryCatch,
  type Str,
} from "plgg";

const register =
  (write: (key: string) => Promise<number>) =>
  (input: unknown) =>
    proc(input, asStr, (key: Str) =>
      tryCatch(write)(key.content),
    );

const calls: string[] = [];
const save = register(async (key) =>
  calls.push(key),
);

const invalid = await save("");
assert.ok(isErr(invalid));
assert.equal(invalid.content.__tag, "InvalidError");
assert.deepEqual(calls, []);
const saved = await save("east");
assert.ok(isOk(saved));
assert.equal(saved.content, 1);
assert.deepEqual(calls, ["east"]);

const closed = register(() =>
  Promise.reject(new Error("store closed")),
);
const failed = await closed("west");
assert.ok(isErr(failed));
assert.equal(failed.content.__tag, "Defect");
```

`push` の戻り値は追加後の長さです。`east` の場合はその数値が成功値になり、空文字の場合は配列が空のままです。書き込みに失敗した場合は、`tryCatch` が拒否された Promise を `Err(Defect)` に変換します。入力の誤りは `InvalidError` のままなので、接続を調べるべきときに利用者に名前の訂正を求めずに済みます。

## Promise の拒否をどこで受けるか

`proc` は入力そのものを最初に await します。そこにすでに拒否された Promise が来ると、結果を返す前に `proc` 自体が拒否されます。末尾の関数が返した Promise の拒否も呼び出し側に届きます。同じ関数を途中に置くと、次の段がその Promise を待つため、今回の Error は `Err(Defect)` になります。次の段に渡した関数自体は呼ばれません。失敗する外部 API を呼ぶ関数を `tryCatch` で包んでおけば、その関数を先頭・途中・末尾のどこに置いても同じ戻り値を扱えます。

```ts
import assert from "node:assert/strict";
import { proc, tryCatch } from "plgg";

const read = (_key: string): Promise<string> =>
  Promise.reject(new Error("closed"));

await assert.rejects(
  proc(read("a"), (s) => s.length),
  /closed/,
);
await assert.rejects(proc("a", read), /closed/);

let nextCalls = 0;
const middle = await proc("a", read, (s) => {
  nextCalls++;
  return s.length;
});
assert.ok(middle.isErr());
assert.equal(middle.content.__tag, "Defect");
assert.equal(nextCalls, 0);

const safeRead = tryCatch(read);
assert.equal(
  (await proc("a", safeRead)).__tag,
  "Err",
);
```

`proc` の戻り値の型には各段の失敗理由と `Defect` が含まれます。失敗理由をステータスや画面の文言に変えるのは、その理由に応じて再試行や取り消しを選ぶ処理が済んでからにします。`proc` は後続の処理を止めますが、すでに終わった書き込みは残ります。二つの更新を一緒に取り消すには [SQL トランザクション](/storage/)を使います。

失敗の種類ごとに呼び出し側の表示を変える例は[不在と失敗](/concepts/result/)で確認できます。値の変換だけなら同期の `pipe` で十分です。同じ変換を繰り返すなら `flow` で関数にまとめられます。どちらも各段に前の戻り値をそのまま渡すため、途中に `Result` があれば、そのタグを処理する関数を明示します。[proc の実装](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg/src/Flowables/proc.ts)
