# plgg-ir-thesis

論証構造を記述・検証するための方言パッケージです。概念、関係、主張、および主張どうしを結ぶフレームを日本語の予約語で記述すると、評価器がモデル検査を実行し、条件を満たせば受理、満たさなければ反例付きの診断を返します。LLM が構築した議論の論理的整合性を機械的に検証したいときに使います。

[plgg-ir-manifest](/packages/plgg-ir-manifest/) と同様、[plgg-ir-syntax](/packages/plgg-ir-syntax/) で S 式を読み込み、[plgg-ir-language](/packages/plgg-ir-language/) の基盤の上で検査を行います。`manifest` が業務ドメインモデルを扱うのに対し、このパッケージは論証と反論のグラフを扱います。[plgg-ir-thesis-proof](/packages/plgg-ir-thesis-proof/) はこのパッケージを用いた形式証明の実例集です。

```text
plgg-ir-syntax ── plgg-ir-language ─┬─ plgg-ir-thesis ── plgg-ir-thesis-proof
                                    └─ plgg-ir-manifest
```

```plgg-flow
node Src at -200 -180 label "主張とフレーム"
node Asr at -200 -108 label "主張 → 関係グラフ"
node Frm at -8 -108 label "フレーム → 攻撃"
node Req at -8 -36 label ":要求"
node Sever at -8 36 label "遮断"
node Cover at 112 36 label "被覆"
node Judge at 112 108 label "モデル検査"
node Acc at 256 180 label "accept"
node Ctr at 112 180 label "反例付き診断"
Src -> Asr
Src -> Frm
Asr -> Req
Frm -> Req
Req -> Sever
Req -> Cover
Sever -> Judge
Cover -> Judge
Judge -> Acc
Judge -> Ctr
```

各 `主張` から導出関係のグラフを、各 `フレーム` から関係への攻撃集合を組み立てます。フレームの `:要求` に指定された性質（`遮断` または `被覆`）をモデル検査器が検証し、成立すれば受理、不成立なら具体的な反例を含む診断を返します。

## インストール

```sh
npm install plgg plgg-ir-syntax plgg-ir-language plgg-ir-thesis
```

## 語彙

トップレベルのフォームは `主張` と `フレーム` の 2 つで、その内部で `概念`・`関係`・`攻撃` を使います。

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

- `主張` は 1 つの `:ロジック` と結論にあたる `:ルート` 概念を持ちます。ロジックは `因果的`・`構成的`・`時間的`・`推移的`・`移動的`・`勾配的`・`演繹的` の 7 種類で、内部のすべての `関係` は同じロジックを共有していなければなりません。
- `フレーム` は主張どうしの対立・反論関係を記述します。`攻撃` の種類は `反駁`・`切り崩し`・`掘り崩し` の 3 種類で、`:要求` には反論として満たすべき完全性条件を指定します。

## 使い方

### 主張をコンパイルする

`compileThesis` は `Result<CompiledThesis, ReadonlyArray<SemDiagnostic>>` を返します。成功時には解析済みノード配列、バージョン付きの正規形 IR `(plgg-ir-thesis 1 ...)`、および攻撃グラフにおける Dung の grounded extension（反論を退けて生き残る主張の集合 `surviving`）が得られます。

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

### ロジックの混在を検出する

`主張` が宣言したロジックと異なるロジックを持つ `関係` が含まれている場合、該当位置の範囲情報を持った診断が返ります。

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
| `compileThesis(source)` | 構造解析とすべての検証パスを実行し、`CompiledThesis` を返す |
| `CompiledThesis` | `nodes`・`canonical`・`surviving` を保持するコンパイル結果の型 |
| `normalizeThesisSource(source)` | モデル検証を行わず構造の正規化のみを実行 |
| `thesisLanguage` / `thesisDialect` | 単体用の `Language` と合成用の `Dialect` |
| `verifyThesis(nodes)` | 解析済みノード群に検証パスを適用して診断配列を返す |
| `groundedExtension(nodes)` | 主張間の攻撃グラフから Dung の grounded extension を算出 |
| `LOGIC_KINDS` / `ATTACK_TYPES` | 7 種類のロジックと 3 種類の攻撃種別の定数一覧 |
| `Assertion` / `Frame` / `Concept` / `Relation` / `Attack` | 論証モデルの各型 |
| `isAssertionNode` | `ThesisNode` が `Assertion` かどうかを判定する型ガード |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

## 関連

- [plgg-ir-thesis-proof](/packages/plgg-ir-thesis-proof/)
- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
