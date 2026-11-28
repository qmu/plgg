# 非同期処理を順番に実行し、失敗したら止める

検証用と保存用の関数を先に両方呼んで Promise を作ってしまうと、入力に誤りが見つかる頃には書き込みが始まっています。そこで `proc` には、これから実行する処理を関数として渡します。`proc` は一つの処理が終わるのを待ち、結果が `Ok` なら中身を次の関数に渡します。途中で `Err` が返れば、それ以降の関数は呼びません。

## 空文字を渡したときに書き込みが始まらないことを確かめる

名前を登録する `register` には、外部ストレージに書き込む関数を引数として渡します。テストでは、呼ばれるたびに名前を配列に追加する関数を渡します。これで、外部ストレージに接続しなくても、何回、どの名前で書き込みを試みたかが分かります。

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

空文字を渡したときは `asStr` で検証に失敗し、書き込みを記録する配列 `calls` は空のままです。`east` を渡すと、配列に名前が一つ入ります。`push` は追加後の配列の長さを返すので、このとき `save` が返す結果は `Ok(1)` です。

保存先が閉じていて書き込めなかった場合は、`tryCatch` が Promise の拒否を `Err(Defect)` に変換します。名前の検証に失敗したときは、元の `InvalidError` が返ります。二つを区別しておけば、接続を調べるべき場面で利用者に名前の訂正を求めずに済みます。

## 読み取りの Promise が拒否されたとき、どこでエラーを受け取るか

次の例では、読み取り用の `read` を呼ぶと必ず失敗し、その Promise は `Error("closed")` で拒否されます。この `read` をどこで呼ぶかによって、`proc` の呼び出し側が受け取る結果は変わります。

- 最初の引数に `read("a")` を渡すと、`proc` はまずその Promise を `await` します。ここで拒否されると、`Result` を返す前に `proc` の Promise も拒否されます。
- 最後に呼ぶ関数として `read` を渡した場合も、Promise の拒否はそのまま呼び出し側に届きます。
- `read` のあとにもう一つ関数がある場合は、`proc` が次の関数を呼ぶ前に読み取りの完了を待ちます。そこでこの例の `Error` を受け取り、`Err(Defect)` を返します。次の関数は一度も呼ばれません。

外部 API の呼び出しが失敗する可能性があるなら、その API を呼ぶ関数を `tryCatch` で包みます。こうしておけば、その関数を先頭、途中、末尾のどこで使っても、呼び出し側は同じ形の `Err` を受け取れます。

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

`proc` の戻り値の型には、それぞれの関数が返す失敗理由と `Defect` が含まれます。再試行や取り消しが必要な場合は、失敗理由を読んで先にその処理を済ませます。HTTP のステータスや画面に表示するメッセージに変換するのはそのあとです。`proc` で残りの関数を止めても、すでに終わった書き込みは残ります。二つの更新を一緒に取り消すには、[SQL のトランザクション](/storage/)を使います。

失敗の種類に応じて利用者に再接続や権限の申請を案内する例は、[在庫を照会する章](/concepts/result/)で扱います。値を順に変換するだけなら同期の `pipe` を使えます。同じ変換を繰り返し使うなら、`flow` で一つの関数にまとめられます。どちらも前の関数の戻り値をそのまま次に渡すので、途中で `Result` が返る場合は、そのタグに応じて処理する関数を自分で指定します。[proc が結果を待って次の関数を呼ぶ箇所](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg/src/Flowables/proc.ts)
