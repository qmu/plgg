# plgg-ir-thesis

A dialect for argumentation structures. You write concepts, relations, assertions, and frames between assertions with Japanese keywords; the evaluator model-checks them and either accepts or returns a diagnostic with a counterexample. Use it to verify the structure of an argument an LLM has assembled.

Like [plgg-ir-manifest](/packages/plgg-ir-manifest/), it reads source with [plgg-ir-syntax](/packages/plgg-ir-syntax/) and checks it with the [plgg-ir-language](/packages/plgg-ir-language/) framework. The manifest dialect describes a domain model; this one describes an argument. The two dialects do not depend on each other. [plgg-ir-thesis-proof](/packages/plgg-ir-thesis-proof/) is a worked proof example built on this package.

```text
plgg-ir-syntax ── plgg-ir-language ─┬─ plgg-ir-thesis ── plgg-ir-thesis-proof
                                    └─ plgg-ir-manifest
```

> Experimental. The API may change.

```plgg-flow
node Src at -200 -180 label "Assertions + frames"
node Asr at -200 -108 label "Assertion → graph"
node Frm at -8 -108 label "Frame → attacks"
node Req at -8 -36 label "Requirement"
node Sever at -8 36 label "Severing"
node Cover at 128 36 label "Coverage"
node Judge at 128 108 label "Model check"
node Acc at 272 180 label "accept"
node Ctr at 128 180 label "Counterexample"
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

Each `主張` (assertion) builds a graph of derivation relations and each `フレーム` (frame) collects attacks against those relations. The frame's `:要求` (requirement) picks severing (`遮断`) or coverage (`被覆`), and the evaluator model-checks that property and returns either an accept or a counterexample.

## Install

```sh
npm install plgg plgg-ir-syntax plgg-ir-language plgg-ir-thesis
```

## Vocabulary

The top-level forms are `主張` (assertion) and `フレーム` (frame). `概念` (concept), `関係` (relation), and `攻撃` (attack) are used inside them.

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
  :要求 (遮断 前提→ルート)          ; or (被覆 全関係)
  (攻撃 s1 掘り崩し r1)
  (攻撃 s2 切り崩し r2))
```

- A `主張` (assertion) has one `:ロジック` (logic) and a `:ルート` (root conclusion) concept. The logic is one of seven kinds: `因果的` (causal), `構成的` (compositional), `時間的` (temporal), `推移的` (transitional), `移動的` (transfer), `勾配的` (gradient), and `演繹的` (deductive). Every relation (`:接続元` source to `:接続先` target) must share the assertion's logic.
- A `フレーム` (frame) relates assertions (for example `:種別 反論`, a rebuttal frame). Attacks are one of three types: `反駁` (rebut), `切り崩し` (undercut), and `掘り崩し` (undermine). `:要求` (requirement) names the completeness condition to check: `(遮断 前提→ルート)` (severing every premise-to-root path) or `(被覆 全関係)` (covering every relation).
- In the snippet above, `撤退論` (market-exit argument) derives `撤退判断` (exit decision) from `需要縮小` (shrinking demand) via `売上減` (falling sales), and `継続論による反論` (rebuttal from `継続論`, the stay-in-market argument) attacks relations `r1` and `r2`.

## Usage

### Compile an assertion

`compileThesis` returns `Result<CompiledThesis, ReadonlyArray<SemDiagnostic>>`. On success it holds the analyzed nodes, the versioned canonical IR `(plgg-ir-thesis 1 ...)`, and the grounded extension of the attack graph (the set of surviving assertions).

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

### Mixed logic is rejected

A relation whose logic differs from its assertion's yields a ranged diagnostic.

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

## Main API

| Name | Description |
| --- | --- |
| `compileThesis(source)` | Runs structural analysis and every verification pass; returns `CompiledThesis`. |
| `CompiledThesis` | The result type with `nodes`, `canonical`, and `surviving`. |
| `normalizeThesisSource(source)` | Structural normalization only, without verification. |
| `thesisLanguage` / `thesisDialect` | The `Language` and the composable dialect. |
| `verifyThesis(nodes)` | Runs the verification passes over analyzed nodes and returns diagnostics. |
| `groundedExtension(nodes)` | Computes the Dung grounded extension of the attack graph. |
| `LOGIC_KINDS` / `ATTACK_TYPES` | The seven logic kinds and three attack types. |
| `Assertion` / `Frame` / `Concept` / `Relation` / `Attack` | Model types. |
| `isAssertionNode` | Tests whether a `ThesisNode` is an assertion. |

## Related

- [plgg-ir-thesis-proof](/packages/plgg-ir-thesis-proof/)
- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
