# plgg-ir-thesis-proof

`plgg-ir` スタック上で動作する形式証明の実例パッケージです。概念メタモデルの語彙（`主張`・`関係`・`フレーム`・`攻撃`）で記述された論証の性質を検証し、要件を満たす論証には `accept` を、不備のある論証にはソース範囲付きの反例を出力します。[plgg-ir-thesis](/packages/plgg-ir-thesis/) の具体的な利用例を確認したいときに参照してください。

このパッケージ自体は独自の検証エンジンを持たず、同梱された例題ソースを [plgg-ir-thesis](/packages/plgg-ir-thesis/) の `compileThesis` に渡して結果をレポート形式に整形します。下位層の [plgg-ir-language](/packages/plgg-ir-language/) と [plgg-ir-syntax](/packages/plgg-ir-syntax/) は `plgg-ir-thesis` を介して利用されます。

```text
plgg-ir-syntax ── plgg-ir-language ── plgg-ir-thesis ── plgg-ir-thesis-proof
```

```plgg-flow
node Comp at -190 -120 label "COMPLETE_SEVERING"
node Doc at -190 -40 label "DOCTORED_COVERAGE"
node Deb at -190 60 label "論争空間の攻撃グラフ"
node Verdict at 30 -80 label "rebuttalVerdict"
node Compile at 250 -80 label "compileThesis"
node Ground at 30 60 label "grounded extension"
node Lines at 250 60 label "レポート出力行"
Comp -> Verdict
Doc -> Verdict
Verdict -> Compile
Deb -> Ground
Compile -> Lines
Ground -> Lines
```

同梱されている例題ソースは、反論の完全性を検査する例（`COMPLETE_SEVERING`・`DOCTORED_COVERAGE` など）と、複数の主張が対立する論争空間の攻撃グラフから grounded extension（生存する主張集合）を求める例の 2 系統に分かれています。実際の検証はすべて `compileThesis` が担い、このパッケージは受理または反例のレポート行に整形します。

## インストール

```sh
npm install plgg plgg-ir-syntax plgg-ir-language plgg-ir-thesis plgg-ir-thesis-proof
```

## 検証する性質

- 反論の完全性（`撤退論` 対 `継続論`）
  - **遮断**：攻撃された関係を取り除いたあと、前提からルート結論へ至る導出経路が 1 本も残らないこと。
  - **被覆**：対象となる主張のすべての関係に対して攻撃が宣言されていること。
  - 完全な反論 `継続論による反論` は受理されます。一方、攻撃を 1 つ取り除いた例題では、遮断検査で残存経路 `競合参入 →r3→ 撤退判断` が、被覆検査で未攻撃の関係 `r3` がそれぞれ反例として報告されます。
- Dung の生存判定：論争空間の攻撃グラフから grounded extension を算出します。

## 使い方

### 個別の反論判定を実行する

例題のソース文字列は定数としてエクスポートされています。`rebuttalVerdict` は 1 つのソースを検証し、結果の行配列を返します。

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

### 論争空間の生存判定を実行する

`debateVerdict` は `論争空間` のソースをコンパイルし、生き残る主張（survivors）と敗退する主張（defeated）を整形して返します。

```ts
import assert from "node:assert/strict";
import { debateVerdict, 論争空間 } from "plgg-ir-thesis-proof";

assert.deepEqual(debateVerdict(論争空間), [
  "  survivors (生存): {増税必要論, 外需回復論}",
  "  defeated (敗退):  {景気失速論}",
]);
```

### 証明レポート全体を出力する

`proofReport()` はすべての例題の判定結果をまとめた行配列を返します。モノレポ内では以下のスクリプトでも同じレポートを出力できます。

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
| `proofReport()` | 全例題の証明レポートを行の配列として取得 |
| `rebuttalVerdict(label, source)` | 反論の完全性を判定し、`accept` または反例付きの `REJECT` 行を生成 |
| `debateVerdict(source)` | 論争空間の生存・敗退判定結果を行の配列として取得 |
| `COMPLETE_SEVERING` / `DOCTORED_SEVERING` | 遮断を要求する完全な反論と、攻撃を 1 つ欠落させた反論の例題ソース |
| `COMPLETE_COVERAGE` / `DOCTORED_COVERAGE` | 被覆を要求する完全な反論と、攻撃を 1 つ欠落させた反論の例題ソース |
| `論争空間` | Dung の生存判定に用いる複数主張の例題ソース |
| `proofVocabulary()` | 例題で使用するロジック種別と攻撃種別の一覧 |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

## 関連

- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
