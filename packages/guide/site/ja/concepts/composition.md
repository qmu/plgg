# pipe・cast・proc

plgg には、関数をつなぐ道具が四つあります。

| 関数 | 受け取るもの | 途中の失敗 | 非同期 |
| --- | --- | --- | --- |
| `pipe(x, f, g, …)` | 値と関数 | 扱わない（そのまま渡す） | 扱わない |
| `flow(f, g, …)` | 関数だけ | 扱わない | 扱わない |
| `cast(x, f, g, …)` | 値と、`Result` を返す関数 | 最初の失敗で止まる | 扱わない |
| `proc(x, f, g, …)` | 値と、値・`Result`・`Promise` を返す関数 | 最初の失敗で止まる | 待つ |

```plgg-flow
node In at -150 -165 label "input: unknown"
node S1 at -150 -55 label "asStr：Result を返す"
node S2 at -150 55 label "toLowerCase：値を返す"
node S3 at -150 165 label "tryCatch(save)：Promise"
node Ok at 120 165 label "Ok<T>"
node Err at 200 -55 label "Err<E>：拒否は Defect"
In -> S1
S1 -> S2 "Ok の中身" step
S2 -> S3
S3 -> Ok "待って渡す"
S1 -> Err "ここで停止"
S3 -> Err
```

図は下の `register` を `proc` で書いたときの流れです。`pipe` と `flow` は`toLowerCase` のような値を返す関数だけを、`cast` は `asStr` のような `Result` を返す関数だけを扱います。`proc` は三種類を混ぜられ、最初の `Err` で残りを飛ばします。

## pipe と flow

`pipe` は値を左から右へ関数に通します。`flow` は関数をつないだ新しい関数を作ります。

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

plgg の関数は、設定を先に受け取り、データを最後に受け取ります。`mapResult(f)` は「`Result` を受け取る関数」を返すので、そのまま `pipe` に並べられます。

## cast

`cast` は、`Result` を返す関数を順に適用し、失敗したところで止まります。検証に使います。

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

`proc` は、ふつうの値を返す関数、`Result` を返す関数、`Promise` を返す関数を混ぜてつなげます。途中で `Err` が返れば止まり、`Promise` は待ってから次に渡します。戻り値は `Promise<Result<T, Error>>` です。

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

`proc` の中で `Promise` が拒否されると、`proc` 自体も拒否されます。外の API は `tryCatch` で包んでから渡してください。包んでおけば、拒否は `Err` の `Defect` になります。

## どれを使うか

- 値を変換するだけなら `pipe`
- 同じ変換を何度も使うなら `flow`
- `unknown` を検証するなら `cast`
- 検証してから保存する、のように非同期の処理が入るなら `proc`

## 次に読む

- [match](/concepts/match/)
- [サーバーとクライアント](/packages/plgg-server/)：`proc` で書いた HTTP ハンドラー
