# 非同期処理

plgg に独自の非同期ランタイムはありません。非同期処理は通常の `Promise` で扱い、失敗しうる処理は `Promise<Result<T, E>>` で表します。plgg ではこの型エイリアスとして `PromisedResult<T, E>` を提供しています。

```plgg-flow
node Ext at -216 0 label "外部の非同期関数"
node TC at -216 105 label "tryCatch"
node PR at -216 210 label "PromisedResult"
node Proc at 0 210 label "proc（直列実行）"
node All at 0 315 label "Promise.all（並行実行）"
node Ok at 0 105 label "Ok<T>"
node Err at 216 210 label "Err<Defect | E>"
node Arr at 216 315 label "Result<T, E>[]"
Ext -> TC "reject しうる"
TC -> PR
PR -> Proc
PR -> All
Proc -> Ok
Proc -> Err
All -> Arr
```

非同期処理のデータの流れです。外部の非同期関数は `tryCatch` で包んで `PromisedResult` に変換します。順番に実行するなら `proc` に、並行して実行するなら `Promise.all` に渡します。

## Promise の reject を Result に変換する

外部ライブラリの非同期関数は、`Promise` の reject によって失敗を通知します。`tryCatch` で包むと、reject が `Err<Defect>` に変換されます。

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

`Defect` は「予期しない例外」を表す plgg のエラー型です。元の例外オブジェクトは `cause` に保持されます。

## 順番に実行する

`proc` は前のステップの `Promise` が解決するのを待ってから次のステップに値を渡します。途中で `Err` が返ると、残りのステップは実行されません。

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

`tryCatch` で包まずに渡すと、`proc` が返す `Promise` 自体が reject されます。外部 API は必ず `tryCatch` で包んでから渡してください。

## 並行して実行する

複数の非同期処理を並行して実行するときは、`Promise.all` で待機し、返ってきた `Result` の配列を処理します。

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

- [plgg-server](/packages/plgg-server/)
- [plgg-sql](/packages/plgg-sql/)
