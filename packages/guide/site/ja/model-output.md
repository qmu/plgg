# モデルの構造化出力と実行計画

モデルから応答が届いても、JSON の構文が壊れていたり、受付先にない分類名が返ったりすることがあります。`plgg-kit` の `generateObject` はプロバイダーごとの応答から値を取り出し、成功時も型は `unknown` のまま返します。たとえば分類結果を受け取る側で、許可した分類名だけを次に渡せます。

## 応答の読み取りと分類名の検査

下の例では送信関数だけを差し替えます。API キーの取得や通信は不要です。返す JSON を変えると、プロバイダーの形式から値を取り出せたのに、業務上の検証で止まる場合を再現できます。

```ts
import assert from "node:assert/strict";
import {
  asObj,
  asSoftStr,
  cast,
  forProp,
  ok,
  proc,
  refine,
} from "plgg";
import { generateObject, openai } from "plgg-kit";

const asQueue = (v: unknown) =>
  cast(
    v,
    asSoftStr,
    refine(
      (s: string) =>
        s === "returns" || s === "orders",
      "Unknown queue",
    ),
  );

const classify = (reply: string) =>
  proc(
    generateObject({
      provider: openai({
        model: "fixture",
        apiKey: "offline",
      }),
      userPrompt: "Which queue handles a refund?",
      schema: {
        type: "object",
        properties: {
          queue: {
            type: "string",
            enum: ["returns", "orders"],
          },
        },
        required: ["queue"],
        additionalProperties: false,
      },
      post: () => async () =>
        ok({
          output: [
            { content: [{ text: reply }] },
          ],
        }),
    }),
    (raw) =>
      cast(raw, asObj, forProp("queue", asQueue)),
  );

const answer = await classify(
  '{"queue":"returns"}',
);
assert.ok(answer.isOk());
assert.equal(answer.content.queue, "returns");
assert.equal(
  (await classify('{"queue":"misc"}')).__tag,
  "Err",
);
assert.equal((await classify("{")).__tag, "Err");
```

応答の外側にある `output` や `content` はプロバイダーの形式です。アプリが使うのは、中のテキストを読んで得た `queue` だけです。`misc` は文字列として読めても、この受付には該当する窓口がありません。別のプロバイダーを使うと外側の読み方は変わりますが、受付側の規則はそのまま使えます。窓口を増やすときは、モデルに送るスキーマと受け入れる値の両方を変更します。

## 計画を読めることと実行できること

分類名を一つ決めれば済むなら、検証した値を返して処理を終えられます。`plgg-foundry` を使うのは、依頼に応じて登録済みの操作を組み合わせたい場合です。`blueprint` が生成する計画を Alignment と呼びます。`operate` は入口から操作名をたどり、レジスターに書いた値を後の操作に渡します。この版のパッケージが公開しているのは計画の検証と参照に使う関数です。次は生成済みの計画で、入口が指す操作を引けるか確かめます。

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

どちらの計画も `asAlignment` を通ります。一方、入口の名前を `absent` にした計画では最初の操作すら見つかりません。実行エンジンの `operate` と、それを呼ぶ `runFoundry` はこの版の公開入口から import できません。エンジンの動きはパッケージ内の実装で確認できます。登録した処理を呼ぶ計画では、操作名に対応する関数が存在するかも実行時に調べます。さらに `maxOperationLimit` に達するとエラーになるので、繰り返しのある計画も無制限には進みません。この回数制限から利用料を計算することはできません。[計画を実行する処理](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-foundry/src/Foundry/usecase/operate.ts)

## 見積もりと実績を分ける

実行前に入力の規模や費用を見積もる処理は `plgg-token-metering` にあります。対応する語彙を渡して数えた本文のトークン数と、校正データに基づく推定値では精度の根拠が違います。出力の長さは呼び出し前には決まらないため、予算を見積もる側で想定値や上限を決めます。実行後は報告された使用量を入力・出力・キャッシュなどの区分ごとに単価に掛けます。たとえばテスト用の単価を100万トークン当たり入力3ドル、出力15ドルとすると、それぞれ100万トークンを使った合計は18ドルです。同じ表にキャッシュ読み取りの単価がなければ、キャッシュを使わなかった回はそのまま計算できます。利用量がある区分の単価がなければ `MissingPriceError` になり、既知の単価で埋め合わせることはありません。[費用の計算で検査する条件](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-token-metering/src/domain/usecase/estimateCost.spec.ts)
