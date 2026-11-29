# plgg-ir-thesis-proof

`plgg-ir` の上で動く形式証明の実例です。概念メタモデルの語彙（`主張` / `関係` / `フレーム` / `攻撃`）で書いた論証について性質を証明し、正しい論証には `accept` を、欠けのある論証には範囲付きの反例を出力します。[plgg-ir-thesis](/packages/plgg-ir-thesis/) の使い方を具体例で確かめたいときに読んでください。

このパッケージは独自の検証器を持ちません。例のソースを [plgg-ir-thesis](/packages/plgg-ir-thesis/) の `compileThesis` に渡し、その結果を報告に整えるだけです。下の層の [plgg-ir-language](/packages/plgg-ir-language/) と [plgg-ir-syntax](/packages/plgg-ir-syntax/) は `plgg-ir-thesis` を通して使われます。

```text
plgg-ir-syntax ── plgg-ir-language ── plgg-ir-thesis ── plgg-ir-thesis-proof
```

> 実験的なパッケージです。

```plgg-flow
node Comp at -190 -120 label "COMPLETE_SEVERING"
node Doc at -190 -40 label "DOCTORED_COVERAGE"
node Deb at -190 60 label "討論の攻撃グラフ"
node Verdict at 30 -80 label "rebuttalVerdict"
node Compile at 250 -80 label "compileThesis"
node Ground at 30 60 label "grounded extension"
node Lines at 250 60 label "出力行"
Comp -> Verdict
Doc -> Verdict
Verdict -> Compile
Deb -> Ground
Compile -> Lines
Ground -> Lines
```

左の列はこのパッケージが持つ例のソースです。上の段は反論の判定（`COMPLETE_SEVERING` などの例）、下の段は討論の攻撃グラフで、生き残った論点が grounded extension になります。判定そのものは `compileThesis` が行い、このパッケージは結果を受理か反例の出力行に整えるだけです。

## インストール

```sh
npm install plgg plgg-ir-syntax plgg-ir-language plgg-ir-thesis plgg-ir-thesis-proof
```

## 証明する性質

- 反論の完全性（撤退論 対 継続論）
  - 遮断：攻撃された関係を取り除くと、前提からルートへの導出経路が残らない。
  - 被覆：すべての関係に攻撃が宣言されている。
  - 完全な反論 `継続論による反論` は受理されます。攻撃を 1 つ外すと、遮断では残った経路 `競合参入 →r3→ 撤退判断` が、被覆では攻撃のない関係 `r3` が反例になります。
- Dung の生存判定：論争空間の攻撃グラフから grounded extension を求めます。

## 使い方

### 個々の判定を実行する

例のソースは定数として公開されています。`rebuttalVerdict` は 1 つのソースを判定し、出力の行を返します。

```ts
import assert from "node:assert/strict";
import { COMPLETE_SEVERING, DOCTORED_COVERAGE, rebuttalVerdict
} from "plgg-ir-thesis-proof";

assert.deepEqual(
  rebuttalVerdict("遮断", COMPLETE_SEVERING),
  ["  遮断: accept"],
);

assert.deepEqual(
  rebuttalVerdict("被覆", DOCTORED_COVERAGE),
  [
    "  被覆: REJECT",
    "      反例 (counterexample): 被覆 継続論による反論: unattacked r3 (relation r3 has no declared attack)",
  ],
);
```

### 生存判定を実行する

`debateVerdict` は論争空間のソースをコンパイルし、生き残る主張と敗れる主張を返します。

```ts
import assert from "node:assert/strict";
import { debateVerdict, 論争空間 } from "plgg-ir-thesis-proof";

assert.deepEqual(debateVerdict(論争空間), [
  "  survivors (生存): {増税必要論, 外需回復論}",
  "  defeated (敗退):  {景気失速論}",
]);
```

### 報告全体を出力する

`proofReport()` はすべての判定をまとめた行の配列を返します。リポジトリでは次のコマンドでも同じ報告を出力します。

```sh
cd packages/plgg-ir-thesis-proof && npm run prove
```

```ts
import assert from "node:assert/strict";
import { proofReport } from "plgg-ir-thesis-proof";

const report = proofReport();
assert.ok(
  report.includes("  遮断 (severing): accept"),
);
assert.ok(
  report.includes("  遮断 (severing): REJECT"),
);
console.log(report.join("\n"));
```

## 主な API

| 名前 | 説明 |
| --- | --- |
| `proofReport()` | 証明の報告全体を行の配列で返します。 |
| `rebuttalVerdict(label, source)` | 反論の完全性を判定し、`accept` または `REJECT` と反例を返します。 |
| `debateVerdict(source)` | 論争空間の生存判定を返します。 |
| `COMPLETE_SEVERING` / `DOCTORED_SEVERING` | 遮断を要求する完全な反論と、攻撃を 1 つ外した反論。 |
| `COMPLETE_COVERAGE` / `DOCTORED_COVERAGE` | 被覆を要求する完全な反論と、攻撃を 1 つ外した反論。 |
| `論争空間` | 生存判定に使う論争空間のソース。 |
| `proofVocabulary()` | 使用するロジックの種類と攻撃の種類。 |

## 関連

- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
