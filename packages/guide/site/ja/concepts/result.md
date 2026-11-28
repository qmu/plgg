# 不在と失敗を戻り値で区別する

在庫を問い合わせたとき、「在庫数が0」「商品が未登録」「台帳を読めない」では次に取る行動が違います。件数だけを返す関数では、三つとも 0 と表示してしまいかねません。問い合わせが成功したかは `Result`、成功した問い合わせで商品が見つかったかは `Option` で表せます。

## 問い合わせの結果を読む

下の `stockLabel` は台帳の読み方を知りません。呼び出し側から三通りの戻り値を渡すだけで、表示の仕様を確かめられます。

```ts
import assert from "node:assert/strict";
import {
  box,
  fromNullable,
  matchOption,
  matchResult,
  ok,
  err,
  type Box,
  type Option,
  type Result,
} from "plgg";

type Unavailable = Box<"Unavailable", string>;
type Stock = Result<Option<number>, Unavailable>;

const ledger = new Map([["clip", 0]]);
const read = (sku: string): Stock =>
  ok(fromNullable(ledger.get(sku)));

const stockLabel = matchResult(
  (_reason: Unavailable): string => "Try again",
  matchOption(
    (): string => "Unknown product",
    (count: number): string => String(count),
  ),
);

assert.equal(stockLabel(read("clip")), "0");
assert.equal(
  stockLabel(read("pen")),
  "Unknown product",
);
assert.equal(
  stockLabel(err(box("Unavailable")("offline"))),
  "Try again",
);
```

`fromNullable` が不在にするのは `null` と `undefined` です。台帳にある 0 は `Ok(Some(0))` のまま表示まで届きます。未登録なら `Ok(None)` なので、問い合わせのやり直しを促す理由はありません。`Unavailable` はこの作例で定義した失敗です。ログには理由を残し、表示には問い合わせをやり直せることだけを伝えられます。

`box` はタグと中身を組にします。ここでは理由の文字列に `Unavailable` という種類を付けました。同じ仕組みで二種類の ID を区別できますが、タグを付けるだけでは中身の妥当性は決まりません。外部入力を ID にする場合は先に検証します。

## 不在を失敗として扱う地点を選ぶ

一覧なら未登録のまま表示しても構いません。発注するには商品が必要です。発注の入口でだけ不在に理由を付けると、台帳の読み取り側は表示にも発注にも使えます。

```ts
import assert from "node:assert/strict";
import {
  chainResult,
  err,
  mapResult,
  none,
  ok,
  okOr,
  some,
  type Option,
  type Result,
} from "plgg";

type Reason = "offline" | "unknown product";
type Read = Result<Option<number>, Reason>;
const requireCount = (count: Option<number>) =>
  okOr<Reason>("unknown product")(count);
const forOrder = chainResult(requireCount);

const absent: Read = ok(none());
assert.equal(
  mapResult(requireCount)(absent).__tag,
  "Ok",
);
const missing = forOrder(absent);
assert.equal(missing.__tag, "Err");
assert.equal(missing.content, "unknown product");
assert.equal(
  forOrder(err("offline")).content,
  "offline",
);
assert.equal(forOrder(ok(some(0))).content, 0);
```

`mapResult` は関数の戻り値を成功値として包みます。上の `absent` では中身が `Err` でも外側は `Ok` です。`chainResult` は関数が返した `Result` を次の結果にするので、発注側は一度の分岐で失敗を扱えます。逆に `toOption` で読み取り失敗を不在にしてしまうと、後から「商品を登録する」「台帳への接続を直す」を選び分けられません。

表示の種類が二つを超えるなら、種類ごとにタグを付けた union を作り、`match` で分岐する方法もあります。新しい種類を足したとき、全ての分岐を列挙している箇所は型検査の対象になります。既定の分岐を置いた箇所は、新しい種類もその分岐で処理します。[タグごとの分岐を検査する spec](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg/src/Flowables/match.spec.ts)

たとえば在庫を読めない理由に「再接続が必要」と「権限の申請が必要」の二種類があるなら、単にエラーメッセージを表示するだけでは次の行動を選べません。次は、その二種類を受け取る表示関数です。`Denied` の分岐を外すと、戻り値を常に文字列にするという約束を満たせず、型検査で分かります。

```ts
import assert from "node:assert/strict";
import {
  box,
  match,
  pattern,
  type Box,
} from "plgg";

type Failure =
  | Box<"Offline", string>
  | Box<"Denied", string>;
const action = (f: Failure): string =>
  match(f)(
    [pattern("Offline")(), () => "Reconnect"],
    [
      pattern("Denied")(),
      (e) => "Request access to " + e.content,
    ],
  );

assert.equal(
  action(box("Offline")("ledger")),
  "Reconnect",
);
assert.equal(
  action(box("Denied")("stock")),
  "Request access to stock",
);
```
