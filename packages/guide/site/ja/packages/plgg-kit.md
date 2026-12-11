# plgg-kit

LLM（大規模言語モデル）から JSON Schema に沿った構造化出力を取得するためのパッケージです。OpenAI・Anthropic・Google の 3 つのプロバイダーを共通のインターフェースで扱え、結果はすべて `Result` で返ります。また、OpenAI Realtime API 用の一時キー発行機能も備えています。

```plgg-flow
node Oa at -250 -165 label "openai"
node An at -250 -75 label "anthropic"
node Go at -250 15 label "google"
node Sch at -10 -165 label "Schema とプロンプト"
node Gen at -10 -75 label "generateObject"
node Post at 196 -75 label "post"
node Raw at 196 15 label "unknown"
node Cast at 196 105 label "キャスター"
node Out at 196 200 label "Result<T>"
Oa -> Gen
An -> Gen "Provider"
Go -> Gen
Sch -> Gen
Gen -> Post "リクエスト"
Post -> Raw step
Raw -> Cast
Cast -> Out "検証"
```

3 つのプロバイダーは共通の `Provider` 型として `generateObject` に渡します。HTTP リクエストは `post` 経由で送信され、返ってきた `unknown` の値を plgg のキャスターで検証することで型付きの `Result<T>` を得ます。

## インストール

```sh
npm install plgg plgg-kit
```

実際に API を呼び出すには、利用するプロバイダーの API キーが必要です。

## 構造化出力を取得する

プロバイダー、JSON Schema、プロンプトを `generateObject` に渡します。戻り値の成功側は `unknown` であるため、続けて plgg のキャスターで検証してから利用します。

API キーは各プロバイダーのコンストラクターに `{ model, apiKey }` で明示的に渡すか、環境変数（`OPENAI_API_KEY`・`ANTHROPIC_API_KEY`・`GEMINI_API_KEY`）で設定します。

### 通信をモックしてテストする

`generateObject` はオプションで通信関数 `post` を受け取ります。省略時は実際の API エンドポイントへ送信しますが、テストでは固定のレスポンスを返す関数に差し替えることでネットワーク通信なしに検証できます。

```ts
import assert from "node:assert/strict";
import { asObj, asSoftStr, asVecOf, cast, forProp, ok, type Datum,
  type Dict } from "plgg";
import { generateObject, openai } from "plgg-kit";

const sent: string[] = [];
const fakePost =
  ({ url }: { url: string; headers: Dict }) =>
  (_data: Datum) => {
    sent.push(url);
    return Promise.resolve(
      ok({
        output: [
          {
            content: [
              { text: '{"tags":["math","poetry"]}' },
            ],
          },
        ],
      }),
    );
  };

const result = await generateObject({
  provider: openai({
    model: "gpt-4.1",
    apiKey: "sk-test",
  }),
  userPrompt: "Tag this: Ada Lovelace",
  schema: {
    type: "object",
    properties: {
      tags: { type: "array", items: { type: "string" } },
    },
    required: ["tags"],
  },
  post: fakePost,
});

assert.ok(result.isOk());
const tags = cast(
  result.content,
  asObj,
  forProp("tags", asVecOf(asSoftStr)),
);
assert.ok(tags.isOk());
assert.deepEqual(tags.content.tags, ["math", "poetry"]);
assert.equal(sent.length, 1);
```

## プロバイダー

プロバイダーは `Box` のユニオン型です。`openai`・`anthropic`・`google` にモデル名のみ、または `{ model, apiKey }` を渡して生成します。`match` で分岐する際は `openAI$`・`anthropic$`・`google$` のパターンを使います。

```ts
import assert from "node:assert/strict";
import { match } from "plgg";
import { anthropic, anthropic$, asGoogle, google$, openAI$, openai,
  type Provider } from "plgg-kit";

const vendor = (p: Provider): string =>
  match(p)(
    [openAI$(), () => "OpenAI"],
    [anthropic$(), () => "Anthropic"],
    [google$(), () => "Google"],
  );

assert.equal(vendor(openai("gpt-4.1")), "OpenAI");
assert.equal(
  vendor(anthropic({ model: "claude-sonnet-4-5" })),
  "Anthropic",
);

// unknown からプロバイダーを検証する
const raw = {
  __tag: "Google",
  content: { model: "gemini-2.5-flash" },
};
assert.ok(asGoogle(raw).isOk());
assert.ok(asGoogle({ __tag: "Google" }).isErr());
```

## Realtime API の一時キー発行

`minterFromConfig` は、OpenAI Realtime API 用の短命なエフェメラルキーを発行する `KeyMinter` を `Option` で作ります。サーバー側でマスター API キーから一時キーを発行し、ブラウザーには一時キーだけを渡す構成に使います。`apiKey` が `None` のときは `None` が返るため、API キーが設定されていない環境では音声機能自体を無効化できます。

```ts
import assert from "node:assert/strict";
import { isNone, isSome, none, some } from "plgg";
import { asEphemeralKey, minterFromConfig } from "plgg-kit";

const endpoint =
  "https://api.openai.com/v1/realtime/client_secrets";

assert.ok(
  isNone(
    minterFromConfig({
      apiKey: none(),
      model: "gpt-realtime",
      endpoint,
    }),
  ),
);
assert.ok(
  isSome(
    minterFromConfig({
      apiKey: some("sk-test"),
      model: "gpt-realtime",
      endpoint,
    }),
  ),
);

// レスポンスの検証：必須項目が省略されていれば Err
const key = asEphemeralKey({
  value: "ek_123",
  expires_at: 1767225600,
});
assert.ok(key.isOk());
assert.equal(key.content.expiresAt, 1767225600);
assert.ok(asEphemeralKey({ value: "ek_123" }).isErr());
```

## 主な API

| 名前 | 説明 |
| --- | --- |
| `generateObject({ provider, userPrompt, schema, systemPrompt?, post? })` | JSON Schema に沿った出力を LLM に生成させて `PromisedResult<unknown, unknown>` を取得 |
| `openai`・`anthropic`・`google` | 各プロバイダー設定を生成するコンストラクター |
| `Provider`・`OpenAI`・`Anthropic`・`Google` | プロバイダーのユニオン型と各バリアント型 |
| `openAI$`・`anthropic$`・`google$` | `match` で使うプロバイダーのパターン |
| `asOpenAI`・`asAnthropic`・`asGoogle` | `unknown` を各プロバイダーとして検証するキャスター |
| `minterFromConfig(config)` | 設定から `Option<KeyMinter>` を作成 |
| `realtimeKeyMinter(apiKey, model, endpoint)` | OpenAI Realtime API 用の一時キーを発行する `KeyMinter` |
| `KeyMinter`・`MinterConfig` | 一時キー発行器とその設定の型 |
| `EphemeralKey`・`asEphemeralKey` | 一時キーの型とキャスター |

## 注意

- 実験的なパッケージです。公開 API は変更されることがあります。
- 実際の API 呼び出しには、各プロバイダーの API キーと構造化出力対応モデルが必要です。
- マスター API キーをブラウザーへ直接公開しないでください。ブラウザーから Realtime API に接続する場合は、必ずサーバー側で一時キーを発行してください。

## 関連

- [plgg](/packages/plgg/)
- [plgg-foundry](/packages/plgg-foundry/)
- [plgg-test](/packages/plgg-test/)
