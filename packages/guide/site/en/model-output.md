# Validating model output and executing a plan

Receiving a reply, parsing its JSON and finding a usable application value are three different outcomes. The `generateObject` adapter in `plgg-kit` extracts a value from a provider-specific reply. Even on success its payload has type `unknown`. A caller that classifies tickets can check the category before handing it to another operation.

## Decode the reply and check the category

Replace only the sending function in this example. It needs no credentials or network. Changing the inner JSON exercises the case where the provider reply decodes but fails the application's rule.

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

The outer `output` and `content` fields belong to this provider's reply format. The application consumes only the `queue` in the parsed text. The string `misc` is readable but identifies no queue in this desk. Changing providers changes how the envelope is read. The desk can reuse its acceptance rule. When adding a queue, update both the schema sent to the model and the values accepted by the application.

## A readable plan still has to execute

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

Both plans pass `asAlignment`. The second plan cannot even locate its first operation. The execution engine `operate` and its caller `runFoundry` are internal to this checkout. Neither is exported from the package root. You can trace execution in the repository source. A plan that invokes an application function also needs a matching registered operation. Execution stops with an error at `maxOperationLimit`, bounding plans that loop. That operation limit alone cannot predict the cost of a model call. [Plan execution](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-foundry/src/Foundry/usecase/operate.ts)

## Separate forecasts from observed usage

`plgg-token-metering` handles estimates of input size and cost. A token count computed with the appropriate vocabulary has a different basis from an estimate using calibration data. Output length is unknown before a call, so the caller supplies its expectation or ceiling when budgeting. Afterward, use reported usage and price input, output and cache buckets separately. For example, the test fixture prices a million input tokens at three dollars and a million output tokens at fifteen, for a combined eighteen. With zero cache reads, the calculation can still succeed without a cache-read rate. A used bucket with no known rate produces `MissingPriceError`. The calculation cannot silently substitute some other bucket's rate. [Cost calculation test cases](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-token-metering/src/domain/usecase/estimateCost.spec.ts)
