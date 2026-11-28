# 実行前にモデルの応答と操作の計画を確かめる

問い合わせをどの窓口に回すか、モデルに選んでもらうとします。返信が届いても、中の JSON を読めない場合や、モデルが存在しない窓口を選んでしまう場合があります。`plgg-kit` の `generateObject` は、プロバイダーごとに異なる形式の応答から値を取り出します。成功した場合もその値の型は `unknown` なので、まずアプリ側で、指定された窓口が受付先の一覧にあるかを調べます。モデルに一連の操作を提案させる場合は、計画に書かれた最初の操作が実際に見つかるかも、実行前に確かめます。

## モデルの応答を読み、問い合わせ先の窓口名を確かめる

ここでは返品を扱う `returns` と、注文を扱う `orders` の二つの窓口を用意します。テストでは送信関数を差し替えて、あらかじめ用意した応答を返すので、API キーを取得したり、実際に通信したりする必要はありません。返信に含める JSON を変えて、応答を読み取れない場合と、読み取れたけれど窓口が見つからない場合を試せます。

```ts
import assert from "node:assert/strict";
import {
  asObj, asSoftStr, box, cast, forProp, mapErr, ok, proc, refine,
} from "plgg";
import { generateObject, openai } from "plgg-kit";

const queues = ["returns", "orders"];
const asQueue = (value: unknown) =>
  cast(
    value,
    asSoftStr,
    refine((name: string) => queues.includes(name), "Unknown queue"),
  );

const envelope = (text: string) => ({
  output: [{ content: [{ text }] }],
});

const classify = async (reply: unknown) => {
  const decoded = await generateObject({
    provider: openai({ model: "fixture", apiKey: "offline" }),
    userPrompt: "Which queue handles a refund?",
    schema: {
      type: "object",
      properties: { queue: { type: "string", enum: queues } },
      required: ["queue"],
      additionalProperties: false,
    },
    post: () => async () => ok(reply),
  });
  return proc(
    mapErr(box("ProviderReply"))(decoded),
    (raw) => mapErr(box("TicketFields"))(
      cast(raw, asObj, forProp("queue", asQueue)),
    ),
    (ticket) => ticket.queue,
  );
};

const answer = await classify(envelope('{"queue":"returns"}'));
assert.ok(answer.isOk());
assert.equal(answer.content, "returns");
const extra = await classify(envelope('{"queue":"orders","id":7}'));
assert.ok(extra.isOk());
assert.equal(extra.content, "orders");

const unknownQueue = await classify(envelope('{"queue":"misc"}'));
assert.ok(unknownQueue.isErr());
assert.equal(unknownQueue.content.__tag, "TicketFields");
for (const reply of [envelope("{"), { output: [] }]) {
  const badReply = await classify(reply);
  assert.ok(badReply.isErr());
  assert.equal(badReply.content.__tag, "ProviderReply");
}
```

問い合わせを振り分けるのに必要なのは、`queue` に入った窓口名です。窓口を増やすときは `queues` に名前を追加します。モデルに渡すスキーマにも、返ってきた名前を検証する関数にも同じ一覧を使っているので、両方に新しい窓口が反映されます。スキーマでは余分な項目を禁止していますが、応答に `id` が混じっていても、この例の関数は `queue` の値を検証し、窓口名だけを次の処理に渡します。

`ProviderReply` が返ったら、まずプロバイダーの応答を調べてください。この例では `output[0].content[0].text` に本文があるか、その本文を JSON として読めるかを確認します。`TicketFields` が返ったなら、JSON を読むところまでは成功しています。たとえば `queue` が `misc` なら、新しい窓口として受け付けるか、送り手に既存の窓口を選び直してもらうかを判断できます。

## 計画に書かれた最初の操作を名前で探す

問い合わせを振り分けるだけなら、検証した窓口名を返せば処理は終わります。依頼に応じて登録済みの操作をいくつか組み合わせたいときには、`plgg-foundry` が使えます。`plgg-foundry` では、`blueprint` が作る操作の計画を Alignment と呼びます。実行を担当する `operate` は、計画の開始位置から名前をたどって操作を順に呼びます。途中の値をレジスターと呼ぶ保存場所に書いておくと、後の操作でその値を使えます。

この版のパッケージから利用できるのは、計画の形式を確かめたり、計画中の操作を名前で探したりする関数です。次の例では計画を手で作ります。`ingress.next` に最初の操作名を書き、`operations` にその名前の操作があるか調べます。

```ts
import assert from "node:assert/strict";
import { isErr, isOk } from "plgg";
import {
  asAlignment,
  findOperations,
} from "plgg-foundry";

const plan = (first: string) =>
  asAlignment({
    analysis: "Route a ticket",
    ingress: { type: "ingress", next: first },
    operations: [
      {
        type: "assign",
        name: "pick",
        address: "r0",
        value: '"returns"',
        next: "egress",
      },
    ],
    egress: {
      type: "egress",
      result: [{ name: "queue", address: "r0" }],
    },
  });

const firstStep = (first: string) => {
  const result = plan(first);
  assert.ok(isOk(result));
  const alignment = result.content;
  return findOperations(alignment.ingress.next)(
    alignment,
  );
};

const found = firstStep("pick");
assert.ok(isOk(found));
assert.equal(found.content.type, "assign");
const missing = firstStep("absent");
assert.ok(isErr(missing));
assert.match(missing.content.message, /absent/);
```

`asAlignment` は計画の形式を調べるので、最初の操作名を `pick` にしても `absent` にしても成功します。次に `findOperations` が、指定された名前で操作を探します。`absent` という操作はありませんが、`ingress.next` を宣言済みの `pick` に直せば、`r0` に値を代入する `assign` が見つかります。これで最初の操作が分かります。この時点では、その代入も、それに続く操作もまだ実行していません。

実際に計画を動かす `operate` と、それを呼ぶ `runFoundry` は、この版ではパッケージ名から import できません。パッケージ内の実装を見ると、計画から登録済みの処理を呼ぶときには、その名前に対応する関数があるかを実行時にも調べています。操作の回数が `maxOperationLimit` に達するとエラーになるため、繰り返しのある計画もそこで止まります。モデルの利用料金を計算するには、操作の回数とは別に、モデルが何トークン使ったかを調べます。[計画を実行する関数と回数の上限](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-foundry/src/Foundry/usecase/operate.ts)

## モデルが使ったトークン数から料金を計算する

実行前に予算を見積もるときは、入力のトークン数と、出力が何トークンになりそうかを基に計算します。実行後に料金を求めるときは、プロバイダーが入力、出力、キャッシュの読み取りなどに分けて報告した使用量を使います。ここでは入力と出力をそれぞれ 100 万トークンとし、100 万トークンあたりの単価を入力は 3 ドル、出力は 15 ドルに設定します。どちらもテスト用の単価です。

```ts
import assert from "node:assert/strict";
import { some } from "plgg";
import {
  countOf, estimateCost, modelId, modelPrices, perMTok,
  tokenUsage, usdAmountValue,
} from "plgg-token-metering";

const rates = modelPrices({
  model: modelId("fixture"),
  inputPerMTok: perMTok(3),
  outputPerMTok: some(perMTok(15)),
  provenance: {
    source: "example",
    retrievedAt: "2026-01-01",
    note: "test rates",
  },
});
const price = (cached: number) => estimateCost(tokenUsage({
  inputTokens: countOf(1_000_000),
  outputTokens: countOf(1_000_000),
  cacheReadTokens: countOf(cached),
}))(rates);

const plain = price(0);
assert.ok(plain.isOk());
assert.equal(usdAmountValue(plain.content.total), 18);
const cached = price(1);
assert.ok(cached.isErr());
assert.equal(cached.content.__tag, "MissingPriceError");
```

キャッシュから読み取ったトークンが 0 なら、入力の 3 ドルと出力の 15 ドルで合計は 18 ドルです。同じ単価表のままキャッシュの読み取りを 1 トークンに変えると、`MissingPriceError` が返ります。この表にはキャッシュから読み取った分の単価がないためです。その単価を確かめて表に加えてから、もう一度計算してください。
