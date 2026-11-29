# plgg-kit

Get JSON of a fixed shape out of an LLM (large language model). One function covers OpenAI, Anthropic and Google. Results come back as a `Result`; nothing throws.

```plgg-flow
node Oa at -220 -150 label "openai"
node An at -220 -50 label "anthropic"
node Go at -220 50 label "google"
node Sch at 30 -150 label "Schema and prompts"
node Gen at 30 -50 label "generateObject"
node Post at 30 50 label "post"
node Raw at -200 150 label "unknown"
node Cast at -48 150 label "Caster"
node Out at 166 150 label "Result<T>"
Oa -> Gen
An -> Gen "Provider"
Go -> Gen
Sch -> Gen
Gen -> Post "request"
Post -> Raw "JSON reply" step
Raw -> Cast
Cast -> Out "validate"
```

All three providers enter `generateObject` as one `Provider`. The request goes out through `post`, and the `unknown` reply becomes a typed `Result` only after a plgg caster validates it.

## Install

```sh
npm install plgg plgg-kit
```

You need an API key for the provider you use.

## Structured output

Pick a provider and pass a JSON Schema and prompts to `generateObject`. The value it returns is `unknown`, so validate it with a plgg caster before use.

Pass the API key to the provider as `{ model, apiKey }`, or set it in the environment as `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` or `GEMINI_API_KEY`.

### Example: running without the network

`generateObject` accepts `post`. When it is omitted, plgg's `postJson` sends the request to the real API. In tests, replace it with a function that returns a fixed response. The example below runs end to end this way, with no network.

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

## Providers

A provider is a `Box`. Build one with `openai`, `anthropic` or `google`, passing a model name or `{ model, apiKey }`. To branch with `match`, use `openAI$`, `anthropic$` and `google$`.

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

// Validate from unknown
const raw = {
  __tag: "Google",
  content: { model: "gemini-2.5-flash" },
};
assert.ok(asGoogle(raw).isOk());
assert.ok(asGoogle({ __tag: "Google" }).isErr());
```

## Ephemeral keys for the Realtime API

`minterFromConfig` builds a minter for short-lived OpenAI Realtime API keys. The server mints an ephemeral key from the standing key, and only the ephemeral key goes to the browser. When `apiKey` is `None` it returns `None`, so the voice feature can be hidden entirely when there is no key.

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

// Validate the response: a missing field is an Err
const key = asEphemeralKey({
  value: "ek_123",
  expires_at: 1767225600,
});
assert.ok(key.isOk());
assert.equal(key.content.expiresAt, 1767225600);
assert.ok(asEphemeralKey({ value: "ek_123" }).isErr());
```

## Main API

| Name | Description |
| --- | --- |
| `generateObject({ provider, userPrompt, schema, systemPrompt?, post? })` | Have an LLM generate JSON that follows a schema; returns `PromisedResult<unknown, unknown>` |
| `openai`, `anthropic`, `google` | Build a provider |
| `Provider`, `OpenAI`, `Anthropic`, `Google` | Provider types |
| `openAI$`, `anthropic$`, `google$` | Patterns for `match` |
| `asOpenAI`, `asAnthropic`, `asGoogle` | Validate `unknown` as a provider |
| `minterFromConfig(config)` | Build an `Option<KeyMinter>` from a config |
| `realtimeKeyMinter(apiKey, model, endpoint)` | A `KeyMinter` that mints Realtime API ephemeral keys |
| `KeyMinter`, `MinterConfig` | The minter type and its config |
| `EphemeralKey`, `asEphemeralKey` | The ephemeral key type and its validator |

## Notes

- This package is experimental. The API may change.
- Real generation needs an API key for each provider and a model that supports structured output.
- Never send an API key to the browser. To use the Realtime API from a browser, mint an ephemeral key on the server.

## Related

- [plgg](/packages/plgg/)
- [plgg-test](/packages/plgg-test/)
