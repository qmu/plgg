# plgg-token-metering

Counts the input tokens an LLM API will bill for, without the provider's tokenizer library, and prices them. Use it to estimate cost before calling an API, or to record what was used.

```plgg-flow
node Card at -190 -130 label "cardFor → ModelCard"
node Est at 40 -175 label "estimatorCounter (estimate)"
node Bpe at 40 -85 label "exactBpeCounter (vocab)"
node Counter at 250 -130 label "TokenCounter"
node Text at -190 0 label "Text + class"
node Count at 250 0 label "countTokens → TokenEstimate"
node Prices at -190 90 label "pricesFor → ModelPrices"
node Cost at 250 90 label "projectCost / estimateCost"
Card -> Est
Card -> Bpe
Est -> Counter
Bpe -> Counter
Counter -> Count step
Text -> Count
Count -> Cost "pre-run"
Prices -> Cost "rates + usage"
```

`cardFor` looks up the `ModelCard`, which selects either `estimatorCounter` (with an error band, for models without a published vocabulary) or `exactBpeCounter` (from a vocabulary file) to build a `TokenCounter`. `countTokens` produces a `TokenEstimate`; combined with `pricesFor`, `projectCost` projects pre-run cost intervals while `estimateCost` prices actual API usage.

## Install

```sh
npm install plgg-token-metering plgg
```

## Usage

### Count tokens

Look up the model's card (`ModelCard`), build a counter (`TokenCounter`), and count the text. Every step returns a `Result`, so the chain is one `pipe` and the failure is handled once at the end.

The caller declares the text class (`english`, `japanese`, or `code`). Both the estimation rate and the error band were measured per class.

```ts
import assert from "node:assert/strict";
import { chainResult, isOk, pipe } from "plgg";
import { type ModelCard, type TokenCounter, cardFor, countTokens,
  estimateAccuracy, estimateTokens, estimatorCounter, isEstimatedTokenCount,
  modelId, tokenBounds, tokenCountValue } from "plgg-token-metering";

const counted = pipe(
  cardFor(modelId("claude-sonnet-5")),
  chainResult((card: ModelCard) =>
    estimatorCounter({ card }),
  ),
  chainResult((counter: TokenCounter) =>
    countTokens({
      text: "This is an English prompt. Count its tokens.",
      textClass: "english",
    })(counter),
  ),
);

assert.ok(isOk(counted));
if (isOk(counted)) {
  const estimate = counted.content;
  // Claude's tokenizer is not published, so this is an estimate
  assert.ok(isEstimatedTokenCount(estimate));
  const point = tokenCountValue(
    estimateTokens(estimate),
  );
  const bounds = tokenBounds(estimate);
  assert.ok(
    tokenCountValue(bounds.lower) <= point &&
      point <= tokenCountValue(bounds.upper),
  );
  // The value also says the ±5% target is not met
  assert.equal(
    estimateAccuracy(estimate).withinTargetPct,
    false,
  );
}
```

The resulting `TokenEstimate` is a sum of an exact count (`ExactTokenCount`) and an estimate (`EstimatedTokenCount`). Tell them apart with `match` or a type guard before reading the number. Every result carries its measured error band and source (`AccuracyEvidence`).

### Price usage

Price the usage reported in an API response. Input, output, cache write, and cache read bill at different rates, so the breakdown is kept.

```ts
import assert from "node:assert/strict";
import { chainResult, isOk, pipe } from "plgg";
import { type ModelPrices, countOf, estimateCost, modelId, pricesFor,
  tokenUsage, usdAmountValue } from "plgg-token-metering";

const cost = pipe(
  pricesFor(modelId("gpt-5.5")),
  chainResult((prices: ModelPrices) =>
    estimateCost(
      tokenUsage({
        inputTokens: countOf(1_200),
        outputTokens: countOf(350),
      }),
    )(prices),
  ),
);

assert.ok(isOk(cost));
if (isOk(cost)) {
  assert.ok(
    Math.abs(
      usdAmountValue(cost.content.total) - 0.0165,
    ) < 1e-9,
  );
}
```

If a used bucket has no published rate, the result is a `MissingPriceError`; another bucket's rate is never substituted.

### Unmeasured models are refused

Only the four models that were actually measured are covered. A sibling model may use a different tokenizer, so nothing is guessed.

```ts
import assert from "node:assert/strict";
import { isErr } from "plgg";
import { cardFor, isUnknownModelError, modelId } from "plgg-token-metering";

const card = cardFor(modelId("claude-opus-4-8"));
assert.ok(isErr(card));
if (isErr(card)) {
  assert.ok(isUnknownModelError(card.content));
}
```

### Exact counts for OpenAI and open-weight models

OpenAI and open-weight models are counted exactly from a vocabulary file. The caller supplies the file: this package does no I/O and bundles no vocabulary. Pass OpenAI's vocabulary (about 3.6 MB) to `parseTiktokenVocabulary`, or an open model's `tokenizer.json` to `parseTokenizerJson`, and build a counter with `exactBpeCounter`.

## Main API

| Name | Description |
| --- | --- |
| `modelId` | Build a `ModelId` from a model name. |
| `cardFor` / `pricesFor` | Look up a measured model's card and prices; `UnknownModelError` otherwise. |
| `estimatorCounter` | Build an estimating counter (Claude, Gemini). |
| `exactBpeCounter` | Build an exact counter from a vocabulary (OpenAI, open models). |
| `parseTiktokenVocabulary` / `parseTokenizerJson` | Parse vocabulary files. |
| `countTokens` | Take text and its class; return a `TokenEstimate`. |
| `estimateTokens` / `tokenBounds` / `estimateAccuracy` | Get an estimate's point, range, and accuracy evidence. |
| `isExactTokenCount` / `isEstimatedTokenCount` | Tell an exact count from an estimate. |
| `tokenUsage` / `countOf` | Build usage and token-count values. |
| `estimateCost` | Price usage into a `CostBreakdown`. |
| `projectCost` / `outputBound` / `noOutput` | Project pre-run cost as low, point, and high. |
| `anthropicImageContentTokens` | Anthropic image tokens (width × height / 750). |
| `tokenCountValue` / `usdAmountValue` | Read the number out of a value. |
| `MeteringError` | The sum of `UnknownModelError`, `MissingPriceError`, `MethodMismatchError`, and `VocabularyParseError`. |

## Notes

- Experimental. The public API may change.
- The target is within ±5% of the API-reported count. OpenAI (`gpt-5.5`) and Qwen2.5 measured 0% error. Claude (`claude-sonnet-5`) and Gemini (`gemini-3.1-pro-preview`) publish no tokenizer, so their counts are estimates with 8.54% and 6.60% mean error; the target is not met.
- Error bands are the errors actually observed on small samples, not a guarantee that larger errors never happen.
- The pre-run projection (`projectCost`) is for limit checks. The billed amount is `estimateCost` over the usage in the response.
- No cache rates are included. Supply your own `ModelPrices`, with its source, if you need them.
- The accuracy measurements are in the [README](https://github.com/qmu/plgg/tree/main/packages/plgg-token-metering).

## Related

- [plgg-foundry](/packages/plgg-foundry/)
- [plgg-mcp](/packages/plgg-mcp/)
