# 在庫照会の戻り値で、未登録と読み取りエラーを区別する

台帳に「クリップの在庫は 0 個」と記録してあれば、画面にも 0 と表示できます。商品が台帳にないときや、台帳そのものを読めないときまで 0 と表示すると、利用者には状況が分かりません。在庫数だけを返す代わりに、台帳を読めたかどうかを `Result` で表し、読めた場合は商品が見つかったかどうかも `Option` で表します。

## 台帳を読めたか、商品があったかで表示を変える

表示を決める `stockLabel` は台帳を直接読みません。台帳を読んだ結果を引数に取るので、在庫が 0 の場合、商品が未登録の場合、台帳を読めない場合の三通りを渡せば、それぞれの表示をテストできます。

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

`fromNullable` が「値がない」とみなすのは `null` と `undefined` です。台帳に記録された 0 は値として残るので、`read("clip")` の結果は `Ok(Some(0))` になり、画面には `0` と表示できます。未登録の商品では `Ok(None)` が返ります。台帳は読めているので、利用者には商品が未登録だと知らせれば十分です。

台帳を読めなかったときに返すエラーとして、`Unavailable` を定義しています。`box` を使うと、理由を表す文字列に `Unavailable` というタグを付けられます。たとえばログには `offline` という具体的な原因を残し、画面ではタグに応じて、もう一度試すよう利用者に案内できます。

## 発注時は商品が未登録ならエラーを返す

一覧画面なら「未登録」と表示できますが、商品が見つからないまま発注することはできません。そこで台帳を読む関数は一覧と発注で共用し、発注する側で `None` を「商品が未登録」という理由の付いたエラーに変えます。台帳を読めなかった場合には、元の理由をそのまま返します。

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
const nested = mapResult(requireCount)(absent);
assert.ok(nested.isOk());
assert.ok(nested.content.isErr());
assert.equal(nested.content.content, "unknown product");
const missing = forOrder(absent);
assert.equal(missing.__tag, "Err");
assert.equal(missing.content, "unknown product");
assert.equal(
  forOrder(err("offline")).content,
  "offline",
);
assert.equal(forOrder(ok(some(0))).content, 0);
```

`requireCount` は、商品の登録があれば在庫数を包んだ `Ok` を、なければ `Err("unknown product")` を返す関数です。これを `mapResult` で呼ぶと、関数が返した値をさらに `Ok` で包みます。そのため、未登録を表す `absent` を渡すと、外側のタグは `Ok` でも、中には `Err` が入っています。

`chainResult` を使えば、`requireCount` が返した `Result` がそのまま発注側に返るので、一度の分岐で失敗を扱えます。逆に、`toOption` で台帳を読めなかった場合まで `None` にまとめてしまうと、あとで「商品を登録する」と「台帳への接続を直す」のどちらを案内すべきか判断できません。

台帳を読めない理由ごとに別の操作を案内したいときは、理由ごとにタグを付けて `match` で分岐します。タグを一つずつ挙げて戻り値の型を指定しておくと、エラーの種類を増やしたときに分岐の書き忘れを型検査で見つけられます。既定の分岐を用意していれば、新しく加えたタグはその分岐で処理されます。[タグを追加したときの型を確かめるテスト](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg/src/Flowables/match.spec.ts)

たとえば台帳との接続が切れた場合は再接続を、閲覧権限が足りない場合は権限の申請を案内します。どちらにも同じエラーメッセージを出すと、利用者には次に何をすればよいか分かりません。次の `action` はどちらの理由を受け取っても案内を文字列で返します。`Denied` の分岐を外してみると、必ず文字列を返すという戻り値の型を満たせず、型検査でエラーになります。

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

保存先でエラーが起きて Promise が拒否された場合にも、呼び出し側で使える失敗理由に変換できます。[非同期処理の順序と失敗](/concepts/async/)では、保存先が閉じている場合を例に、その変換を試します。
