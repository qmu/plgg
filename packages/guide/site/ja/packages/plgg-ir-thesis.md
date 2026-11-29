# plgg-ir-thesis

論証構造を書くための方言です。概念、関係、主張、主張どうしをつなぐフレームを日本語のキーワードで書くと、評価器がモデル検査を行い、受理するか、反例を示す診断を返します。LLM が組み立てた議論の構造を機械的に確かめたいときに使います。

[plgg-ir-manifest](/packages/plgg-ir-manifest/) と同じく、[plgg-ir-syntax](/packages/plgg-ir-syntax/) で読み込み、[plgg-ir-language](/packages/plgg-ir-language/) の枠組みで検査します。manifest がドメインモデルを扱うのに対し、こちらは議論を扱います。2 つの方言は互いに依存しません。[plgg-ir-thesis-proof](/packages/plgg-ir-thesis-proof/) は、このパッケージを使った証明の実例です。

```text
plgg-ir-syntax ── plgg-ir-language ─┬─ plgg-ir-thesis ── plgg-ir-thesis-proof
                                    └─ plgg-ir-manifest
```

> 実験的なパッケージです。API は変わる可能性があります。

```plgg-flow
node Src at -170 -150 label "主張とフレーム"
node Asr at 110 -150 label "主張 → 関係のグラフ"
node Frm at 110 -50 label "フレーム → 攻撃"
node Req at -170 -50 label ":要求"
node Sever at -230 50 label "遮断"
node Cover at -60 50 label "被覆"
node Judge at -145 150 label "モデル検査"
node Acc at 100 50 label "accept"
node Ctr at 100 150 label "反例つき診断"
Src -> Asr
Src -> Frm
Asr -> Req step
Frm -> Req step
Req -> Sever
Req -> Cover
Sever -> Judge
Cover -> Judge
Judge -> Acc
Judge -> Ctr
```

上の二段で主張とフレームを分けて `:要求` に集め、下の二段で判定します。右上が主張の側、その下が反論の側です。フレームの `:要求` が遮断か被覆を選び、評価器はその性質を確かめて、受理か反例のどちらかを返します。

## インストール

```sh
npm install plgg plgg-ir-syntax plgg-ir-language plgg-ir-thesis
```

## 語彙

トップレベルのフォームは `主張` と `フレーム` です。`概念`、`関係`、`攻撃` はその内側で使います。

```text
(主張 撤退論
  :ロジック 因果的
  :ルート (概念 撤退判断)
  (関係 r1 :接続元 (概念 需要縮小) :接続先 (概念 売上減))
  (関係 r2 :接続元 (概念 売上減)   :接続先 (概念 撤退判断)))

(フレーム 継続論による反論
  :種別 反論
  :接続元 継続論
  :接続先 撤退論
  :要求 (遮断 前提→ルート)          ; または (被覆 全関係)
  (攻撃 s1 掘り崩し r1)
  (攻撃 s2 切り崩し r2))
```

- `主張` は 1 つの `:ロジック` と `:ルート` の概念を持ちます。ロジックは `因果的` `構成的` `時間的` `推移的` `移動的` `勾配的` `演繹的` の 7 種類です。すべての関係が主張と同じロジックを共有しなければなりません。
- `フレーム` は主張どうしを結びます。`攻撃` の種類は `反駁`、`切り崩し`、`掘り崩し` の 3 つです。`:要求` には検査する条件を書きます。

## 使い方

### 主張をコンパイルする

`compileThesis` は `Result<CompiledThesis, ReadonlyArray<SemDiagnostic>>` を返します。成功時は解析済みのノード、版付きの正規形 IR `(plgg-ir-thesis 1 ...)`、攻撃グラフの grounded extension（生き残る主張の集合）を持ちます。

```ts
import assert from "node:assert/strict";
import { compileThesis } from "plgg-ir-thesis";

const result = compileThesis(`
(主張 撤退論
  :ロジック 因果的
  :ルート (概念 撤退判断)
  (関係 r1 :接続元 (概念 需要縮小) :接続先 (概念 撤退判断)))`);

assert.equal(result.__tag, "Ok");
if (result.__tag === "Ok") {
  assert.ok(
    result.content.canonical.startsWith(
      "(plgg-ir-thesis 1 ",
    ),
  );
  assert.deepEqual(result.content.surviving, [
    "撤退論",
  ]);
}
```

### ロジックの混在を拒否する

関係が主張と異なるロジックを持つと、範囲付きの診断になります。

```ts
import assert from "node:assert/strict";
import { compileThesis } from "plgg-ir-thesis";

const result = compileThesis(`
(主張 撤退論
  :ロジック 因果的
  :ルート (概念 撤退判断)
  (関係 r1
    :接続元 (概念 需要縮小)
    :接続先 (概念 売上減)
    :ロジック 時間的))`);

assert.equal(result.__tag, "Err");
if (result.__tag === "Err") {
  assert.equal(
    result.content[0]?.code,
    "thesis.mixed-logic",
  );
  assert.equal(
    result.content[0]?.message,
    "relation r1 carries logic 時間的 but the assertion declares 因果的",
  );
}
```

## 主な API

| 名前 | 説明 |
| --- | --- |
| `compileThesis(source)` | 構造の解析と検証をすべて行い、`CompiledThesis` を返します。 |
| `CompiledThesis` | `nodes`、`canonical`、`surviving` を持つ結果の型。 |
| `normalizeThesisSource(source)` | 検証を行わない、構造だけの正規化。 |
| `thesisLanguage` / `thesisDialect` | `Language` と、合成用の方言。 |
| `verifyThesis(nodes)` | 解析済みノードに検証パスを適用し、診断を返します。 |
| `groundedExtension(nodes)` | 攻撃グラフの Dung grounded extension を求めます。 |
| `LOGIC_KINDS` / `ATTACK_TYPES` | ロジックの 7 種類と攻撃の 3 種類。 |
| `Assertion` / `Frame` / `Concept` / `Relation` / `Attack` | モデルの型。 |
| `isAssertionNode` | `ThesisNode` が主張かどうかを判定します。 |

## 関連

- [plgg-ir-thesis-proof](/packages/plgg-ir-thesis-proof/)
- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
