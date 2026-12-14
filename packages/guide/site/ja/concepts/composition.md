# pipe・cast・proc

plgg には、関数を合成するための関数が 4 つあります。

| 関数 | 受け取る引数 | 途中の失敗 | 非同期処理 |
| --- | --- | --- | --- |
| `pipe(x, f, g, …)` | 初期値と関数の並び | 関知しない（そのまま次に渡す） | 扱わない |
| `flow(f, g, …)` | 関数の並びのみ | 関知しない | 扱わない |
| `cast(x, f, g, …)` | 初期値と `Result` を返す関数の並び | すべての手順を実行し、失敗をまとめる | 扱わない |
| `proc(x, f, g, …)` | 初期値と、値・`Result`・`Promise` を返す関数の並び | 最初の `Err` で停止する | 完了を待って次に渡す |

```plgg-flow
node In at -150 -165 label "input: unknown"
node S1 at -150 -55 label "asStr：Result を返す"
node S2 at -150 55 label "toLowerCase：値を返す"
node S3 at -150 165 label "tryCatch(save)：Promise"
node Ok at 120 165 label "Ok<T>"
node Err at 200 -55 label "Err<E>（reject → Defect）"
In -> S1
S1 -> S2 "Ok の中身" step
S2 -> S3
S3 -> Ok "完了を待機"
S1 -> Err "ここで停止"
S3 -> Err
```

以下で定義する `register` を `proc` で書いたときの流れです。`pipe` と `flow` は `toLowerCase` のように通常の値を返す関数だけを、`cast` は `asStr` のように `Result` を返す関数だけを扱います。`proc` は値・`Result`・`Promise` の 3 種類を組み合わせて扱え、途中で `Err` が返ると後続の処理をスキップします。

## pipe と flow

`pipe` は値を左から右へ順に関数へ通します。`flow` は複数の関数をつないだ新しい関数を返します。

```ts
import assert from "node:assert/strict";
import { flow, pipe } from "plgg";

const trim = (s: string) => s.trim();
const upper = (s: string) => s.toUpperCase();
const exclaim = (s: string) => s + "!";

assert.equal(pipe("  hi ", trim, upper, exclaim), "HI!");

const shout = flow(trim, upper, exclaim);
assert.equal(shout(" ok "), "OK!");
```

plgg の関数は設定を先に受け取り、データを最後に受け取る形（データラスト）で統一されています。たとえば `mapResult(f)` は「`Result` を受け取る関数」を返すため、そのまま `pipe` のステップとして並べられます。

## cast

`cast` は `Result` を返す関数を順に適用し、成功した値を次の手順に渡します。失敗した後も残りの手順を元の入力で実行し、複数の手順が失敗したときは、すべての失敗を `sibling` に並べた 1 つの `InvalidError` を返します。1 回の呼び出しで問題をすべて報告できるので、入力の検証に使います。

```ts
import assert from "node:assert/strict";
import { asInt, cast, refine, type Int } from "plgg";

const asPercent = (v: unknown) =>
  cast(
    v,
    asInt,
    refine((n: Int) => n >= 0, "negative"),
    refine((n: Int) => n <= 100, "over 100"),
  );

assert.equal(asPercent(42).content, 42);
const over = asPercent(120);
assert.ok(over.isErr());
assert.equal(over.content.content.message, "over 100");
```

## proc

`proc` は、通常の値を返す関数、`Result` を返す関数、`Promise` を返す関数を組み合わせて直列につなぎます。途中で `Err` が返ればその時点で停止し、`Promise` は解決を待ってから次の関数に値を渡します。戻り値の型は `Promise<Result<T, Error>>` です。

```ts
import assert from "node:assert/strict";
import { asStr, proc, tryCatch, type Str } from "plgg";

const saved: string[] = [];
const save = async (key: string) =>
  saved.push(key);

const register = (input: unknown) =>
  proc(
    input,
    asStr,
    (key: Str) => key.content.toLowerCase(),
    tryCatch(save),
  );

const ok = await register("East");
assert.ok(ok.isOk());
assert.deepEqual(saved, ["east"]);

const ng = await register("");
assert.ok(ng.isErr());
assert.equal(ng.content.__tag, "InvalidError");
assert.deepEqual(saved, ["east"]);
```

`proc` の中で `Promise` が reject されると、`proc` が返す `Promise` 自体も reject されます。外部 API は `tryCatch` で包んでから渡してください。`tryCatch` で包めば reject も `Err<Defect>` として扱われます。

## 使い分けの目安

- 値を順に変換するだけなら `pipe`
- 同じ変換パイプラインを再利用するなら `flow`
- `unknown` を同期的に検証するなら `cast`
- 検証のあとに保存などの非同期処理をつなぐなら `proc`

## 次に読む

- [match](/concepts/match/)
- [plgg-server](/packages/plgg-server/)：`proc` で記述する HTTP ハンドラー
