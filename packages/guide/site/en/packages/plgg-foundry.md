# plgg-foundry

A library that has an LLM build an execution plan out of operations you provide, then runs that plan. Use it when you want an LLM to carry out requests using only a fixed set of operations, without writing code.

```plgg-flow
node Req at -220 -160 label "Request"
node Ops at 0 -160 label "Foundry (operations)"
node Llm at -110 -40 label "LLM"
node Plan at 190 -40 label "Alignment (plan)"
node Run at -200 60 label "runFoundry"
node Proc at 0 60 label "processor"
node Sw at 0 180 label "switcher"
node Pack at 150 60 label "packer"
node Out at 290 60 label "Result"
Req -> Llm
Ops -> Llm "descriptions"
Llm -> Plan "structured output"
Plan -> Run "asAlignment" step
Run -> Proc
Run -> Sw
Sw -> Proc "true / false"
Proc -> Pack
Pack -> Out
```

The LLM decides only the plan at the right of the middle row. The plan can use only the operations registered in the Foundry in the top row, and the code runs the bottom rows step by step.

## Install

```sh
npm install plgg-foundry plgg plgg-kit
```

## Usage

The set of available operations is called a *Foundry*. Given a request, the LLM returns an execution plan (an *Alignment*) as structured output, listing operations from the Foundry, and the plan is executed step by step. The LLM can only choose operations you provided.

### Define operations

There are three kinds of operation:

- `makeProcessor`: takes values and returns values.
- `makeSwitcher`: checks a condition and picks the next operation for true or false.
- `makePacker`: the shape of the final result.

`arguments` and `returns` describe the types of the values taken and returned. The LLM reads these descriptions to make its plan.

### `plgg-foundry-text.ts`

```ts
import { makeFoundry, makePacker, makeProcessor } from "plgg-foundry";

export const textFoundry = makeFoundry({
  description: "A foundry that transforms text",
  apparatuses: [
    makeProcessor({
      name: "to-upper",
      description: "Converts text to upper case",
      arguments: { text: { type: "string" } },
      returns: { result: { type: "string" } },
      fn: (medium) => {
        const text = medium.params["text"];
        return {
          result:
            typeof text === "string"
              ? text.toUpperCase()
              : "",
        };
      },
    }),
    makePacker({
      answer: { type: "string" },
    }),
  ],
});
```

### Check a plan

A plan is the JSON the LLM returns as structured output. `asAlignment` validates it into an `Alignment`. The plan below puts a value in register `r0`, stores the result of `to-upper` in `r1`, and returns `r1` as `answer`.

`findProcessor` looks up an operation by the name in the plan's `action`. At run time, values are loaded into `medium.params` according to the plan's `input`, and the operation's `fn` is called. Here that one step is run by hand, without an LLM.

```ts
import assert from "node:assert/strict";
import { isOk } from "plgg";
import { asAlignment, explainFoundry, findProcessor } from "plgg-foundry";
import { textFoundry } from "./plgg-foundry-text.ts";

const alignment = asAlignment({
  analysis: "Upper-case hello",
  ingress: { type: "ingress", next: "set-text" },
  operations: [
    {
      type: "assign",
      name: "set-text",
      address: "r0",
      value: "hello",
      next: "upper",
    },
    {
      type: "process",
      name: "upper",
      action: "to-upper",
      input: [{ variableName: "text", address: "r0" }],
      output: [
        { variableName: "result", address: "r1" },
      ],
      next: "egress",
    },
  ],
  egress: {
    type: "egress",
    result: [{ name: "answer", address: "r1" }],
  },
});
assert.ok(isOk(alignment));

const processor = findProcessor(
  textFoundry,
  "to-upper",
);
assert.ok(isOk(processor));
if (isOk(alignment) && isOk(processor)) {
  const output = await processor.content.content.fn({
    alignment: alignment.content,
    params: { text: "hello" },
  });
  assert.deepEqual(output, { result: "HELLO" });
}

// The Foundry description handed to the LLM
assert.ok(
  explainFoundry(textFoundry).includes("to-upper"),
);
```

Passing an unknown operation name to `findProcessor` returns an `Err`.

### Have the LLM make the plan

The repository source contains `runFoundry` (make a plan from a request and run it), `blueprint` (make the plan only), and `operate` (run a plan). They are not exported from the package entry point (`plgg-foundry`) in the current version. They also call OpenAI structured outputs and need an API key.

## Main API

| Name | Description |
| --- | --- |
| `makeFoundry` | Build a Foundry from operations. Without `provider`, uses `openai("gpt-5.1")`. |
| `makeProcessor` | Build an operation that transforms values. |
| `makeSwitcher` | Build an operation that branches on a condition. |
| `makePacker` | Define the shape of the final result. |
| `findProcessor` / `findSwitcher` | Look up an operation by name. |
| `asAlignment` / `asOrder` | Validate a value into a plan or a request. |
| `explainFoundry` | Render the Markdown description of a Foundry handed to the LLM. |
| `findIngress` / `findOperations` / `findEgress` | Get a plan's entry, operations, and exit. |
| `Foundry` / `Alignment` / `Medium` / `Order` | Types for the Foundry, plan, running values, and request. |

## Notes

- Experimental. The public API may change.
- Planning calls an LLM. The default provider is OpenAI (`openai("gpt-5.1")`) and needs an API key.
- `runFoundry`, `blueprint`, and `operate` are not exported from the package entry point in the current version.
- A run has an operation limit (10 by default; change it with `maxOperationLimit`).

## Related

- [plgg-mcp](/packages/plgg-mcp/)
- [plgg-token-metering](/packages/plgg-token-metering/)
