# A runnable formal-proof worked example (plgg-ir-thesis-proof)

The qmu [概念メタモデル](https://strategy.qmu.dev/metamodel) and its
[metamodel-semantics](https://strategy.qmu.dev/metamodel-semantics)
companion claim that argumentation structures written in the metamodel's
closed vocabulary carry **statically checkable, formally verifiable**
properties: whether a rebuttal is complete, and which assertions survive
an attack graph. The
[`plgg-ir-thesis-proof`](../../packages/plgg-ir-thesis-proof/) package makes
that claim **runnable**. It compiles surface-syntax sources through
[`plgg-ir-thesis`](../../packages/plgg-ir-thesis/) (`主張` / `概念` /
`関係` / `フレーム` / `攻撃`) and demonstrates two flagship semantic
properties, printing `accept` for a valid argument or a ranged
**counterexample trace** for a doctored one — from one command.

## The command

```sh
cd packages/plgg-ir-thesis-proof && npm run prove
```

It bundles the package and runs each flagship example through the full
`compileThesis` evaluator. Because the examples are written directly in
the thesis dialect's surface syntax, the proof exercises the compiler's
own closed vocabulary and verification passes rather than an ad-hoc
re-encoding.

## Case 1 — 反論の完全性 (rebuttal completeness), 撤退論 vs 継続論

The target assertion `撤退論` and the rebuttal frame `継続論による反論`,
from `metamodel-semantics.md` §反論の完全性 (alongside the attacking
assertion `継続論` in `examples/rebuttal.ts`):

```lisp
(主張 撤退論
  :ロジック 因果的
  :ルート (概念 撤退判断)
  (関係 r1 :接続元 (概念 需要縮小) :接続先 (概念 売上減))
  (関係 r2 :接続元 (概念 売上減)   :接続先 (概念 撤退判断))
  (関係 r3 :接続元 (概念 競合参入) :接続先 (概念 撤退判断)))

(フレーム 継続論による反論
  :種別 反論
  :接続元 継続論
  :接続先 撤退論
  :要求 (遮断 前提→ルート)          ; or (被覆 関係)
  (攻撃 s1 掘り崩し r1)
  (攻撃 s2 切り崩し r2)
  (攻撃 s3 掘り崩し r3))
```

Two orthogonal completeness properties are checked by `:要求` model
checking (both are pure graph model-checks over the declared relation
DAG — never a search):

- **遮断 (severing / cut)** — remove every `関係` the frame attacks, then
  check that no premise concept still reaches `:ルート`
  (`¬⟨any*⟩root` on the residual graph). The complete rebuttal severs
  every path, so it is accepted. Removing `(攻撃 s3 掘り崩し r3)` leaves the
  path `競合参入 →r3→ 撤退判断` alive — the surviving-path counterexample.
- **被覆 (coverage)** — check that every `関係` of the target has an attack
  mapped onto it (`[U](edge → attacked)`). Removing `s3` leaves `r3`
  unattacked — the unattacked-relation counterexample.

## Case 2 — Dung 生存判定 (grounded extension), 論争空間

From `metamodel-semantics.md` §検証カタログ 11: three competing arguments
(`増税必要論` / `景気失速論` / `外需回復論`) encoded as `主張` and two
attacks encoded as `反論` frames — `景気失速論` attacks `増税必要論`, and
`外需回復論` attacks `景気失速論`. `compileThesis` computes the Dung
grounded extension (the least fixpoint of Dung's characteristic function)
over the attack graph on `CompiledThesis.surviving`: the survivors are
`{増税必要論, 外需回復論}` (`外需回復論` neutralises `景気失速論`, lifting
its attack on `増税必要論`) and `景気失速論` is defeated.

## Sample output

Running `npm run prove` prints (Node warnings on stderr elided):

```text
== 反論の完全性 (rebuttal completeness) — 撤退論 vs 継続論 ==

完全な反論 (継続論による反論: s1→r1, s2→r2, s3→r3):
  遮断 (severing): accept
  被覆 (coverage): accept

s3 を欠いた反論 ((攻撃 s3 掘り崩し r3) を除去):
  遮断 (severing): REJECT
      反例 (counterexample): 遮断 継続論による反論: surviving path 競合参入 →r3→ 撤退判断
  被覆 (coverage): REJECT
      反例 (counterexample): 被覆 継続論による反論: unattacked r3 (relation r3 has no declared attack)

== Dung 生存判定 (grounded extension) — 論争空間 ==

  survivors (生存): {増税必要論, 外需回復論}
  defeated (敗退):  {景気失速論}
```

The verdicts are also asserted by test suites in the package
(`examples/rebuttal.spec.ts`, `proofVocabulary.spec.ts`,
`proofReport.spec.ts`), alongside the evaluator's own test suites in
`packages/plgg-ir-thesis` (`verifyRequirements.spec.ts`,
`groundedExtension.spec.ts`, `acceptanceCatalog.spec.ts`), so the proof
is reachable three ways: the runnable command, the tests, and this doc.

## How it works

- `examples/rebuttal.ts`, `examples/debate.ts` — the flagship thesis
  surface-syntax sources (`COMPLETE_SEVERING`, `DOCTORED_SEVERING`,
  `COMPLETE_COVERAGE`, `DOCTORED_COVERAGE`, and `論争空間`).
- `proofVocabulary.ts` — re-exports the closed `LOGIC_KINDS` and
  `ATTACK_TYPES` vocabularies from `plgg-ir-thesis`.
- `proofReport.ts` + `entrypoints/prove.ts` — compiles each source with
  `compileThesis` from `plgg-ir-thesis` (whose `verifyRequirements.ts`
  evaluates `遮断` / `被覆` and whose `groundedExtension.ts` computes
  `surviving`) and formats the `accept` / `REJECT` report printed by
  `bin/prove.mjs`.

Every rejection carries a concrete, human-readable trace of exactly why —
the same machine-correctable `SemDiagnostic` shape plgg-ir uses
everywhere.

---

Back to the [plgg-ir guide](guide.md).
