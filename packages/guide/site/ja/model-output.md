# モデルの応答と計画を実行前に検査する

モデルから応答が届いても、JSON の構文が壊れていたり、受付先にない分類名が返ったりすることがあります。`plgg-kit` の `generateObject` はプロバイダーごとの応答から値を取り出し、成功してもその値の型は `unknown` です。まず問い合わせを振り分ける窓口名を検証します。次に、モデルが操作の計画を返す場合に、最初の操作が本当に見つかるかを試します。

## 応答の読み取りと分類名の検査

次の例では送信関数を差し替え、決めておいた応答を返します。API キーの取得や通信は不要です。返す JSON を変えると、プロバイダーの形式から値を取り出せたのに、業務上の検証で止まる場合を再現できます。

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

受付側が使うのは `queue` に入った窓口名だけです。窓口を増やすときは `queues` に名前を追加します。この一覧はモデルに送るスキーマと受付時の検査で共有しています。スキーマでは余分な項目を禁じていますが、例の応答に `id` が混じっていても、次の処理に渡るのは検証済みの窓口名だけです。

この例の `ProviderReply` では、まず `output[0].content[0].text` の有無とその JSON を確認します。`TicketFields` ならそこまでは読めています。たとえば `misc` を追加で受け付けるか、送り手に既存の分類を選び直してもらうかを判断できます。

## 計画の入口が指す操作を確かめる

分類名を一つ決めれば済むなら、検証した値を返して処理を終えられます。`plgg-foundry` を使うのは、依頼に応じて登録済みの操作を組み合わせたい場合です。`blueprint` が生成する計画を Alignment と呼びます。`operate` は入口から操作名をたどり、レジスターに書いた値を後の操作に渡します。この版のパッケージが公開しているのは計画の検証と参照に使う関数です。次の例では計画を手で用意し、入口に書かれた名前で最初の操作が見つかるか確かめます。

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

どちらの計画も `asAlignment` を通ります。一方、入口の名前を `absent` にした計画では最初の操作が見つかりません。入口の `next` を宣言済みの `pick` に直すと、その `assign` が返ります。この検査で分かるのは、実行を始める場所までです。

実行エンジンの `operate` と、それを呼ぶ `runFoundry` はこの版の公開入口から import できません。エンジンの動きはパッケージ内の実装で確認できます。登録した処理を呼ぶ計画では、操作名に対応する関数が存在するかも実行時に調べます。さらに `maxOperationLimit` に達するとエラーになるので、繰り返しのある計画も無制限には進みません。実際の料金を調べるには、モデルの使用量も必要です。[計画を実行する処理](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-foundry/src/Foundry/usecase/operate.ts)

## 報告された使用量から費用を計算する

実行前に予算を見積もるときは、入力のトークン数と想定する出力の長さを用意します。実行後に使うのは、プロバイダーが報告した区分ごとの使用量です。ここでは入力・出力を各100万トークンとし、テスト用の単価をそれぞれ3ドル、15ドルに設定します。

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

キャッシュを使わなければ合計は18ドルです。同じ単価表でキャッシュ読み取りを1トークンにすると失敗します。読み取り用の単価を確認してから計算し直してください。
