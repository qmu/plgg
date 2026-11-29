# plgg-kit

LLM（大規模言語モデル）に、決まった形の JSON を返させるためのパッケージです。OpenAI・Anthropic・Google の三つを同じ関数で扱えます。結果は `Result` で返り、例外は投げません。

```plgg-flow
node Oa at -220 -150 label "openai"
node An at -220 -50 label "anthropic"
node Go at -220 50 label "google"
node Sch at 30 -150 label "Schema とプロンプト"
node Gen at 30 -50 label "generateObject"
node Post at 30 50 label "post"
node Raw at -200 150 label "unknown"
node Cast at -48 150 label "キャスター"
node Out at 166 150 label "Result<T>"
Oa -> Gen
An -> Gen "Provider"
Go -> Gen
Sch -> Gen
Gen -> Post "要求"
Post -> Raw "応答の JSON" step
Raw -> Cast
Cast -> Out "検証"
```

三つのプロバイダーは同じ `Provider` として `generateObject` に入ります。要求は `post` で送られ、返った `unknown` を plgg のキャスターで検証して、初めて型の付いた `Result` になります。

## インストール

```sh
npm install plgg plgg-kit
```

使うプロバイダーの API キーが必要です。

## 構造化された出力を得る

プロバイダーを選び、JSON Schema とプロンプトを `generateObject` に渡します。返る値は `unknown` なので、plgg のキャスターで検証してから使います。

API キーは、プロバイダーに `{ model, apiKey }` で渡すか、環境変数に置きます。環境変数の名前は `OPENAI_API_KEY`・`ANTHROPIC_API_KEY`・`GEMINI_API_KEY` です。

### 例：通信せずに動かす

`generateObject` は `post` を受け取れます。省略すると plgg の `postJson` で本物の API に送ります。テストでは、決まった応答を返す関数に差し替えます。次の例は、この方法で通信せずに最後まで動かしています。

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

プロバイダーは `Box` の値です。`openai`・`anthropic`・`google` にモデル名だけ、または `{ model, apiKey }` を渡して作ります。`match` で分岐するときは `openAI$`・`anthropic$`・`google$` を使います。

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

// unknown から検証する
const raw = {
  __tag: "Google",
  content: { model: "gemini-2.5-flash" },
};
assert.ok(asGoogle(raw).isOk());
assert.ok(asGoogle({ __tag: "Google" }).isErr());
```

## Realtime API の一時キー

`minterFromConfig` は、OpenAI Realtime API の短時間だけ有効なキーを発行するものを作ります。サーバーで常用のキーから一時キーを作り、ブラウザーには一時キーだけを渡します。`apiKey` が `None` なら `None` を返すので、キーが無いときは音声機能そのものを隠せます。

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

// 応答の検証：欠けた項目があれば Err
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
| `generateObject({ provider, userPrompt, schema, systemPrompt?, post? })` | スキーマに沿った JSON を LLM に生成させ、`PromisedResult<unknown, unknown>` を返す |
| `openai`・`anthropic`・`google` | プロバイダーを作る |
| `Provider`・`OpenAI`・`Anthropic`・`Google` | プロバイダーの型 |
| `openAI$`・`anthropic$`・`google$` | `match` で使うパターン |
| `asOpenAI`・`asAnthropic`・`asGoogle` | `unknown` をプロバイダーとして検証する |
| `minterFromConfig(config)` | 設定から `Option<KeyMinter>` を作る |
| `realtimeKeyMinter(apiKey, model, endpoint)` | Realtime API の一時キーを発行する `KeyMinter` |
| `KeyMinter`・`MinterConfig` | 一時キーの発行の型と、その設定 |
| `EphemeralKey`・`asEphemeralKey` | 一時キーの型と、その検証 |

## 注意

- 実験的なパッケージです。API は変わることがあります。
- 実際に生成するには、各プロバイダーの API キーと、構造化された出力に対応したモデルが必要です。
- API キーはブラウザーに渡さないでください。ブラウザーで Realtime API を使うときは、サーバーで一時キーを発行します。

## 関連

- [plgg](/packages/plgg/)
- [plgg-test](/packages/plgg-test/)
