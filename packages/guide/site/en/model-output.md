# Checking model replies and plans before execution

Receiving a reply, parsing its JSON and finding a usable application value are three different outcomes. The `generateObject` adapter in `plgg-kit` extracts a value from a provider-specific reply. Even on success its payload has type `unknown`. First check the queue name returned by a ticket classifier. Then inspect an operation plan and check whether its entry points to a declared operation.

## Decode the reply and check the category

Replace only the sending function in this example. It needs no credentials or network. Changing the inner JSON exercises the case where the provider reply decodes but fails the application's rule.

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

The ticket desk consumes the queue name. Adding a name to `queues` changes both the schema sent to the provider and the local check. The schema disallows extra fields. Even if the reply contains an extra `id`, only the checked name reaches the next operation.

For the `ProviderReply` cases shown here, first inspect `output[0].content[0].text` and its JSON. For `TicketFields`, those steps succeeded. Decide whether to add the new category or ask the sender to use one the desk already accepts.

## Resolve the first operation in a plan

For a single classification you can return the checked value and stop. `plgg-foundry` addresses a different task, composing registered operations in response to a request. The plan produced by `blueprint` is an Alignment. Starting at its entry point, `operate` follows operation names and passes values through registers. The public package in this checkout exposes functions for checking and inspecting a plan. Use a prepared plan to test whether its entry point leads to an operation.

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

Both plans pass `asAlignment`. The second plan points to a missing operation. Change `ingress.next` from `absent` to the declared name `pick` and the lookup returns its assignment. This establishes where execution would start.

The execution engine `operate` and its caller `runFoundry` are internal to this checkout. Neither is exported from the package root. You can trace execution in the repository source. A plan that invokes an application function also needs a matching registered operation. Execution stops with an error at `maxOperationLimit`, bounding plans that loop. That operation limit alone cannot predict the cost of a model call. [Plan execution](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-foundry/src/Foundry/usecase/operate.ts)

## Price the usage reported for a call

To set a budget before a call, supply an input count and an expected output length. After the call, use the usage reported for each bucket. Take one million input tokens and one million output tokens at fixture rates of three and fifteen dollars per million.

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

With zero cache reads the total is eighteen dollars. Change just the cache-read count to one token and the same table is insufficient. Obtain the missing cache-read rate before calculating a total.
