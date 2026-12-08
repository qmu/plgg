# plgg-token-metering

各プロバイダーのトークナイザーライブラリに依存せずに LLM API の課金対象トークン数を計測し、料金を算出するパッケージです。API 呼び出し前に予算の上限を確認したいときや、応答後の実績コストを内訳付きで記録したいときに使います。

```plgg-flow
node Card at -190 -130 label "cardFor → ModelCard"
node Est at 50 -175 label "estimatorCounter（推定）"
node Bpe at 50 -85 label "exactBpeCounter（語彙）"
node Counter at 250 -130 label "TokenCounter"
node Text at -190 0 label "テキストと種類"
node Count at 250 0 label "countTokens → TokenEstimate"
node Prices at -190 90 label "pricesFor → ModelPrices"
node Cost at 250 90 label "projectCost / estimateCost"
Card -> Est
Card -> Bpe
Est -> Counter
Bpe -> Counter
Counter -> Count step
Text -> Count
Count -> Cost "実行前の見積もり"
Prices -> Cost "単価と実績使用量"
```

`cardFor` で取得した `ModelCard` に応じて、語彙非公開モデル向けの `estimatorCounter`（誤差範囲付きの推定）または語彙ファイルを使う `exactBpeCounter`（正確な BPE 分割）から `TokenCounter` を作成し、`countTokens` で `TokenEstimate` を得ます。料金は `pricesFor` の単価表と組み合わせて、実行前の区間見積もりには `projectCost`、API 応答後の実績計算には `estimateCost` を使います。

## インストール

```sh
npm install plgg-token-metering plgg
```

## 使い方

### トークン数を数える

モデルの特性情報（`ModelCard`）を取得し、`TokenCounter` を組み立ててテキストのトークン数を数えます。すべてのステップが `Result` を返すため、1 本の `pipe` で合成して失敗を末尾でまとめて扱えます。

テキストの種類（`english`・`japanese`・`code`）は呼び出し側で指定します。推定比率と誤差範囲が種類ごとに実測されているためです。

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
  // Claude のトークナイザーは非公開のため推定値が返る
  assert.ok(isEstimatedTokenCount(estimate));
  const point = tokenCountValue(
    estimateTokens(estimate),
  );
  const bounds = tokenBounds(estimate);
  assert.ok(
    tokenCountValue(bounds.lower) <= point &&
      point <= tokenCountValue(bounds.upper),
  );
  // ±5% の精度目標を満たしていない事実もデータに含まれる
  assert.equal(
    estimateAccuracy(estimate).withinTargetPct,
    false,
  );
}
```

戻り値の `TokenEstimate` は、正確なトークン数（`ExactTokenCount`）と推定値（`EstimatedTokenCount`）のユニオン型です。`match` または型ガードで判別してから数値を取り出します。いずれの結果にも実測された誤差範囲と根拠（`AccuracyEvidence`）が付随します。

### 使用量から料金を計算する

API レスポンスに含まれる実績トークン使用量から料金を計算します。入力・出力・キャッシュ書き込み・キャッシュ読み込みは単価が異なるため、合算値だけでなく区分ごとの内訳（`CostBreakdown`）を保持したまま返します。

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

単価が未設定の課金区分が使用量に含まれていた場合は、他の単価で代用せず `MissingPriceError` を返します。

### 未計測のモデルはエラーにする

対応しているのは実際に計測・検証を行った 4 モデルのみです。同系列のモデルでもトークナイザーが異なる場合があるため、暗黙の推測は行いません。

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

### OpenAI と公開ウェイトモデルを正確に数える

OpenAI のモデルおよび語彙が公開されているオープンウェイトモデルについては、語彙データから正確に BPE トークン数を計算できます。このパッケージはファイル I/O を行わず語彙データも同梱しないため、語彙ファイルは呼び出し側で読み込んで渡します。OpenAI の語彙（約 3.6 MB）は `parseTiktokenVocabulary` に、公開モデルの `tokenizer.json` は `parseTokenizerJson` に渡し、`exactBpeCounter` でカウンターを作成します。

## 主な API

| 名前 | 内容 |
| --- | --- |
| `modelId` | モデル識別子 `ModelId` の作成 |
| `cardFor` / `pricesFor` | 計測済みモデルの特性カードと単価表の取得（未登録モデルは `UnknownModelError`） |
| `estimatorCounter` | 推定ベースのカウンター作成（Claude・Gemini 向け） |
| `exactBpeCounter` | 語彙データを用いた正確な BPE カウンター作成（OpenAI・公開モデル向け） |
| `parseTiktokenVocabulary` / `parseTokenizerJson` | 語彙ファイル文字列の解析 |
| `countTokens` | テキストと文字種から `TokenEstimate` を算出 |
| `estimateTokens` / `tokenBounds` / `estimateAccuracy` | 推定トークン数・上下限・精度根拠の取得 |
| `isExactTokenCount` / `isEstimatedTokenCount` | 正確値か推定値かを判定する型ガード |
| `tokenUsage` / `countOf` | 実績使用量とトークン数値の作成 |
| `estimateCost` | 使用量と単価表から内訳付き料金（`CostBreakdown`）を算出 |
| `projectCost` / `outputBound` / `noOutput` | 実行前コストを下限・見込み・上限の 3 点区間で見積もり |
| `anthropicImageContentTokens` | Anthropic 画像入力のトークン数算出（幅 × 高さ / 750） |
| `tokenCountValue` / `usdAmountValue` | ドメイン型からプリミティブ数値を取得 |
| `MeteringError` | `UnknownModelError`・`MissingPriceError`・`MethodMismatchError`・`VocabularyParseError` のユニオン型 |

## 注意

- 実験的なパッケージです。公開 API は変更されることがあります。
- 精度目標は API 報告値との誤差 ±5% 以内です。OpenAI（`gpt-5.5`）と Qwen2.5 は誤差 0% を確認しています。一方、トークナイザー非公開の Claude（`claude-sonnet-5`）と Gemini（`gemini-3.1-pro-preview`）は推定となり、平均誤差がそれぞれ 8.54%・6.60% であるため ±5% の目標は満たしていません。
- 誤差範囲は限られた標本で実測された値であり、それを超える誤差が生じないことを保証するものではありません。
- 実行前の区間見積もり（`projectCost`）は予算枠の確認用です。請求額の記録には、API 応答の使用量を `estimateCost` に渡した結果を使ってください。
- 組み込みの単価表にはキャッシュ単価を含めていません。必要な場合は出典情報付きの `ModelPrices` を呼び出し側で定義して渡します。
- 計測結果の詳細はパッケージの [README](https://github.com/qmu/plgg/tree/main/packages/plgg-token-metering) を参照してください。

## 関連

- [plgg-foundry](/packages/plgg-foundry/)
- [plgg-mcp](/packages/plgg-mcp/)
