# 非同期処理

plgg に独自の非同期ランタイムはありません。非同期の処理はふつうの `Promise` で、失敗しうるものは `Promise<Result<T, E>>` で表します。plgg ではこの型を `PromisedResult<T, E>` と呼びます。

```plgg-flow
node Ext at -180 -160 label "外の async 関数"
node TC at -180 -50 label "tryCatch"
node PR at 20 -50 label "PromisedResult<T, E>"
node Proc at -120 50 label "proc：順に待つ"
node Ok at -270 150 label "Ok<T>"
node Err at -120 150 label "Err<Defect | E>"
node All at 180 50 label "Promise.all：並行"
node Arr at 180 150 label "Result<T, E>[]"
Ext -> TC "拒否しうる"
TC -> PR
PR -> Proc step
Proc -> Ok
Proc -> Err "最初の Err"
PR -> All
All -> Arr
```

図は非同期の値の行き先です。外の関数は `tryCatch` で包んで `PromisedResult` にします。順に実行するなら `proc` に、並行に実行するなら `Promise.all` に渡します。

## 例外を Result に変える

外のライブラリの関数は、拒否された `Promise` で失敗を知らせます。`tryCatch` で包むと、拒否が `Err` になります。

```ts
import assert from "node:assert/strict";
import { isErr, tryCatch } from "plgg";

const fetchUser = async (id: string) => {
  if (id === "") throw new Error("empty id");
  return { id };
};

const safeFetch = tryCatch(fetchUser);

const found = await safeFetch("u1");
assert.ok(found.isOk());
assert.equal(found.content.id, "u1");

const failed = await safeFetch("");
assert.ok(isErr(failed));
assert.equal(failed.content.__tag, "Defect");
```

`Defect` は「予期しない失敗」を表す plgg のエラーです。元の例外は `cause` に残ります。

## 順に実行する

`proc` は、前の処理の `Promise` を待ってから次に渡します。途中で `Err` が出たら、残りの処理は実行しません。

```ts
import assert from "node:assert/strict";
import { proc, tryCatch } from "plgg";

const read = (_key: string): Promise<string> =>
  Promise.reject(new Error("closed"));

let calls = 0;
const result = await proc("a", tryCatch(read), (s: string) => {
  calls++;
  return s.length;
});

assert.ok(result.isErr());
assert.equal(calls, 0);
```

`tryCatch` で包まずに渡すと、`proc` が返す `Promise` そのものが拒否されます。外の API は必ず包んでから渡してください。

## 並行して実行する

複数の処理を並行して実行するときは、`Promise.all` で待ち、結果の配列を見ます。

```ts
import assert from "node:assert/strict";
import { isErr, isOk, ok, err, type Result } from "plgg";

const lookup = async (
  id: number,
): Promise<Result<string, string>> =>
  id > 0 ? ok(`item-${id}`) : err(`bad id ${id}`);

const results = await Promise.all(
  [1, 2, -1].map(lookup),
);
assert.deepEqual(
  results.filter(isOk).map((r) => r.content),
  ["item-1", "item-2"],
);
assert.deepEqual(
  results.filter(isErr).map((r) => r.content),
  ["bad id -1"],
);
```

## 次に読む

- [サーバーとクライアント](/packages/plgg-server/)
- [データベース](/packages/plgg-sql/)
