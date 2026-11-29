# plgg-token-metering

LLM の API が課金する入力トークン数を、各社のトークナイザーのライブラリを使わずに数え、料金を見積もります。API を呼ぶ前に費用を見積もりたいとき、使った分を記録したいときに使います。

```plgg-flow
node Card at -190 -130 label "cardFor→ModelCard"
node Est at 50 -175 label "推定（比率と誤差幅）"
node Bpe at 50 -85 label "語彙で正確に数える"
node Counter at 250 -130 label "TokenCounter"
node Text at -190 0 label "文章と種類"
node Count at 250 0 label "countTokens"
node Cost at 250 90 label "料金"
Card -> Est
Card -> Bpe
Est -> Counter
Bpe -> Counter
Counter -> Count step
Text -> Count
Count -> Cost
```

モデルのカードが数え方を決めます。上の段で、`cardFor` がモデルのカードを引き、数え方が二つに分かれます。語彙が公開されていないモデルは上の推定を通り、結果に誤差幅が付きます。どちらの道も同じ `TokenCounter` になり、その真下で `countTokens` が左の文章を数え、さらに下で `estimateCost` が料金にします。

## インストール

```sh
npm install plgg-token-metering plgg
```

## 使い方

### トークンを数える

モデルの情報（`ModelCard`）を引き、数える道具（`TokenCounter`）を作り、テキストを数えます。どの段階も `Result` を返すので、1 本の `pipe` でつなぎ、失敗は最後に一度だけ処理します。

テキストの種類（`english`・`japanese`・`code`）は呼ぶ側が指定します。推定の割合も誤差の範囲も、種類ごとに測ったものだからです。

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
      text: "これは日本語のプロンプトです。トークン数を数えます。",
      textClass: "japanese",
    })(counter),
  ),
);

assert.ok(isOk(counted));
if (isOk(counted)) {
  const estimate = counted.content;
  // Claude のトークナイザーは公開されていないので推定値です
  assert.ok(isEstimatedTokenCount(estimate));
  const point = tokenCountValue(
    estimateTokens(estimate),
  );
  const bounds = tokenBounds(estimate);
  assert.ok(
    tokenCountValue(bounds.lower) <= point &&
      point <= tokenCountValue(bounds.upper),
  );
  // ±5% の目標を満たしていないことも値に含まれます
  assert.equal(
    estimateAccuracy(estimate).withinTargetPct,
    false,
  );
}
```

結果の `TokenEstimate` は、正確な数（`ExactTokenCount`）と推定値（`EstimatedTokenCount`）の和の型です。どちらなのかを `match` か型の判定で区別してから数を読みます。どの結果にも、測定した誤差の範囲と出典（`AccuracyEvidence`）が付いています。

### 料金を計算する

API の応答に含まれる使用量から料金を計算します。入力・出力・キャッシュの書き込み・キャッシュの読み込みは単価が違うので、内訳を残したまま返します。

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

単価が公開されていない区分を使った場合は、別の単価で代用せず `MissingPriceError` を返します。

### 測っていないモデルは断る

対応するのは、実際に測った 4 つのモデルだけです。同じ系列のモデルでもトークナイザーが違うことがあるので、推測はしません。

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

### OpenAI と公開モデルを正確に数える

OpenAI のモデルと公開されたモデルは、語彙のファイルから正確に数えます。語彙のファイルは呼ぶ側が用意します。このパッケージは入出力をせず、語彙も同梱しません。OpenAI の語彙（約 3.6 MB）は `parseTiktokenVocabulary` に、公開モデルの `tokenizer.json` は `parseTokenizerJson` に渡し、`exactBpeCounter` で数える道具を作ります。

## 主な API

| 名前 | 内容 |
| --- | --- |
| `modelId` | モデル名から `ModelId` を作ります。 |
| `cardFor` / `pricesFor` | 測定済みのモデルの情報と単価を引きます。ないときは `UnknownModelError`。 |
| `estimatorCounter` | 推定で数える道具を作ります（Claude・Gemini）。 |
| `exactBpeCounter` | 語彙から正確に数える道具を作ります（OpenAI・公開モデル）。 |
| `parseTiktokenVocabulary` / `parseTokenizerJson` | 語彙のファイルを読みます。 |
| `countTokens` | テキストと種類を受け取り、`TokenEstimate` を返します。 |
| `estimateTokens` / `tokenBounds` / `estimateAccuracy` | 推定値の点、範囲、誤差の根拠を取り出します。 |
| `isExactTokenCount` / `isEstimatedTokenCount` | 正確な数か推定値かを判定します。 |
| `tokenUsage` / `countOf` | 使用量とトークン数の値を作ります。 |
| `estimateCost` | 使用量と単価から、内訳付きの料金（`CostBreakdown`）を返します。 |
| `projectCost` / `outputBound` / `noOutput` | 実行前の料金を、下限・見込み・上限の 3 点で見積もります。 |
| `anthropicImageContentTokens` | Anthropic の画像のトークン数（幅 × 高さ / 750）。 |
| `tokenCountValue` / `usdAmountValue` | 値から数を取り出します。 |
| `MeteringError` | `UnknownModelError`・`MissingPriceError`・`MethodMismatchError`・`VocabularyParseError` の和。 |

## 注意

- 実験的なパッケージです。公開 API は変わることがあります。
- 目標は API が報告する数との誤差 ±5% 以内です。OpenAI（`gpt-5.5`）と Qwen2.5 は誤差 0% でした。Claude（`claude-sonnet-5`）と Gemini（`gemini-3.1-pro-preview`）はトークナイザーが公開されていないので推定になり、平均で 8.54% と 6.60% の誤差があります。目標は満たしていません。
- 誤差の範囲は少ない標本で実際に観測した値です。それより大きな誤差が起きないという保証ではありません。
- 実行前の見積もり（`projectCost`）は上限の確認に使うものです。請求額は、応答の使用量を `estimateCost` で計算します。
- キャッシュの単価は持っていません。必要なら出典付きの `ModelPrices` を自分で用意します。
- 精度の測定結果は [README](https://github.com/qmu/plgg/tree/main/packages/plgg-token-metering) にあります。

## 関連

- [plgg-foundry](/packages/plgg-foundry/)
- [plgg-mcp](/packages/plgg-mcp/)
