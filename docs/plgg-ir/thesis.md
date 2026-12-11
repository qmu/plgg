# The Thesis dialect — argumentation, from syntax to semantics

The **Thesis dialect** (`plgg-ir-thesis`) is the second dialect on the
plgg-ir stack, sitting on the `plgg-ir-language` layer beside the Domain
Manifest (see [the plgg-ir guide](guide.md)). Where the Manifest dialect
models a *domain*, the Thesis dialect models an *argument*: it takes the
core argumentation layer of the qmu
[概念メタモデル](https://strategy.qmu.dev/metamodel) (`主張` / `概念` /
`関係` / `フレーム`) and gives it a **statically checkable, formally
verifiable** meaning — whether a rebuttal is complete, whether an
argument begs the question, whether an analogy preserves structure, and
which assertions survive an attack graph.

> **Scope note (metamodel vs compiler vocabulary)**: The strategy book's
> broader conceptual metamodel also describes higher-level grouping
> constructs (`文脈` / `論旨` / `論評` / `ストラクチャー`). In
> `plgg-ir-thesis` v1, top-level declarations are `主張` and `フレーム`
> (with `:立場` on `主張` capturing stance grouping, and structure-level
> grounded-extension survival computed directly over the `主張` +
> `フレーム` graph).

This guide explains the dialect **from the syntax up, then the semantics**.
For a runnable end-to-end demonstration (the `npm run prove` command and its
output), see [A runnable formal-proof worked example](proof-example.md). The
authoritative conceptual source is the strategy book's
[metamodel](https://strategy.qmu.dev/metamodel) and its
[formal semantics](https://strategy.qmu.dev/metamodel-semantics); this page
is the in-repo, implementation-grounded companion.

---

# Part 1 — The syntax

## 1.1 Why S-expressions

The Thesis surface syntax is an **S-expression** language (Lisp-style
parentheses). It has exactly three lexical elements:

- **atoms** — bare symbols like `撤退論`, `r1`, `因果的`;
- **keywords** — attribute labels that begin with `:`, like `:ロジック`;
- **lists** — parenthesised, nestable `( … )`.

There are no implicit conversions (the way YAML turns `no` into `false` or
`2026-07-17` into a date), position tracking is trivial, and any sub-form
can be sliced out mechanically. That is what makes the syntax a good
contract with a *probabilistic* writer (an LLM): the meaning of a document
is fixed by its brackets, not by a parser's mood. (The longer argument is in
[why a DSL, not YAML](https://strategy.qmu.dev/metamodel-dsl).)

## 1.2 The forms (the vocabulary is closed)

Only the compiler's declared forms and attributes are accepted. Any
unknown top-level form, nested clause, or keyword attribute is rejected
at compile time — the vocabulary is **closed**.

### `主張` (Assertion) — a directed graph of relations between concepts

```lisp
(主張 撤退論                          ; name
  :ロジック 因果的                     ; the relation-forming rule (one of 7 logics)
  :ルート (概念 撤退判断)              ; the root concept (the conclusion)
  (関係 r1 :接続元 (概念 需要縮小) :接続先 (概念 売上減))
  (関係 r2 :接続元 (概念 売上減)   :接続先 (概念 撤退判断))
  (関係 r3 :接続元 (概念 競合参入) :接続先 (概念 撤退判断)))
```

- **`概念` (Concept)** — `(概念 名前 ...)`, a node of the argument graph
  (optional attributes: `:種`, `:時点`, `:変換`, `:重み`).
- **`関係` (Relation)** — `(関係 名前 :接続元 (概念 …) :接続先 (概念 …) ...)`,
  a directed edge from source (`:接続元`) to target (`:接続先`). The name
  (`r1`, `r2`, …) is a **bound identifier**, not a bare string — it can be
  referenced by frames, and a reference that does not resolve is a
  compile error.
- **`:ルート`** — the concept the derivation terminates at. An assertion is
  thus a directed graph "premises → root".
- **`:ロジック`** — the assertion's single relation-forming rule; every
  relation in one assertion shares it (logic uniformity).
- **`:立場`** *(optional)* — the stance an assertion belongs to, used by
  intra-stance consistency and `多面性` blind-spot checks.

### `フレーム` (Frame) — a relation *between* assertions (here, a rebuttal)

```lisp
(フレーム 継続論による反論
  :種別 反論
  :接続元 継続論                       ; the attacking assertion
  :接続先 撤退論                       ; the attacked assertion
  :要求 (遮断 前提→ルート)             ; optional completeness requirement to check
  (攻撃 s1 掘り崩し r1)                ; attack s1 targets relation r1 of 撤退論 (undermine)
  (攻撃 s2 切り崩し r2)
  (攻撃 s3 掘り崩し r3))
```

- **`攻撃` (Attack)** — `(攻撃 攻撃名 攻撃型 攻撃対象)`: declares one typed
  attack against `:接続先`. The third argument (`攻撃対象`) must resolve
  to a **declared relation** of `:接続先` when `攻撃型` is `切り崩し` or
  `掘り崩し`, or to the **root concept** (`:ルート`) of `:接続先` when
  `攻撃型` is `反駁`.
- **Other frame clauses** — `(対応 元概念 先概念)` for `類推` (analogy /
  declared simulation), `(問題 概念名)` for `全対応` (framework totality),
  and `(部分 フレーム名)` for `合成` (frame composition).
- **`:要求`** *(optional)* — the model-checking requirement the verifier
  must evaluate (`(遮断 ...)`, `(被覆 ...)`, or `(多面性 <n>)`). Omitting
  `:要求` requests no completeness or blind-spot check on that frame.

### The closed vocabulary implemented by `plgg-ir-thesis`

- **Top-level forms (2)** — `主張` · `フレーム`.
- **Nested clause forms (6)** — `概念` · `関係` (inside `主張`); `攻撃` ·
  `対応` · `問題` · `部分` (inside `フレーム`).
- **Logics (7)** — `因果的` / `構成的` / `時間的` / `推移的` / `移動的` /
  `勾配的` / `演繹的`.
- **Frame kinds (`:種別`)** — `反論` / `類推` / `全対応` / `合成` / `依存`
  (plus `:要求 (多面性 <n>)` frames).
- **Attack types (3)**, imported from structured argumentation theory:
  - **反駁** (rebut) — attacks the target assertion's `:ルート` concept
    (the conclusion itself);
  - **切り崩し** (undercut) — targets a declared relation (attacking the
    *application of the logic*);
  - **掘り崩し** (undermine) — targets a declared relation (attacking a
    supporting step / premise link).

## 1.3 From text to a typed model

`compileThesis(source)` parses this S-expression source, analyzes it
into **typed `Assertion` / `Frame` nodes** (`ThesisNode`), runs all
verification passes, and emits `{ nodes, canonical, surviving }`.
Unknown forms, malformed attributes, type-mismatched attacks, and
unbound references are rejected as ranged `SemDiagnostic` values. Because
the metamodel is written in Japanese, the closed vocabulary is Japanese
too — so what is verified downstream is *the metamodel's own concept*,
not an ad-hoc re-encoding of it.

---

# Part 2 — The semantics

## 2.1 The foundation: modal logic and model-checking, not proof search

The semantics rests on **modal logic and its model-checking**, not on
the non-deterministic machinery of predicate logic (unbounded ∀/∃,
witness search, unification). This is a structural choice, not a taste:

- **van Benthem's characterisation theorem** — modal logic is *exactly* the
  bisimulation-invariant fragment of first-order logic. A language that can
  only talk about "properties that depend on the shape of the structure"
  lines up precisely with the metamodel's requirement that a framework be
  content-independent.
- **Quantification is guarded** — the modal `◇` / `□` only ever range over
  the declared accessibility relation, so the search-space blow-up of
  unbounded quantifiers never enters at the language level.
- **Finite models, model-checking** — the object under test is a finite
  Kripke model the writer declared; the question asked is model-checking,
  not satisfiability. It runs in polynomial (often linear) time, and it can
  **return a counterexample** (the violating path or unaddressed node).
  That counterexample is the machine-fixable diagnostic the writer's
  loop consumes.

The semantic correspondence: **concept = state (possible world), relation =
accessibility relation typed by its logic, assertion = finite Kripke model +
a root state.**

This realises plgg-ir's motto — *"don't guess; declare and reject"* — in the
argumentation setting: the writer declares the model, the compiler checks a
modal property and either accepts or rejects **with a counterexample**.

## 2.2 反論の完全性 (rebuttal completeness) — `遮断` and `被覆`

An `Assertion` is a directed graph "premises → root". A **premise** is a
concept that appears as the `:接続元` of some relation but never as the
`:接続先` of one (a leaf a derivation starts from). When a `反論` frame
declares `:要求`, `verifyRequirements.ts` runs the requested completeness
model-check over this graph.

### 遮断 (severing / cut)

> After removing every relation the frame attacks, no premise concept still
> reaches the root.

```
attacked  = { target relations referenced by some attack in the frame }
residual  = target relations − attacked
accept    ⟺ no path premise → root exists in `residual`
```

As a modal formula this is **`¬⟨any*⟩root`** on the residual graph: no
iterated-reachability path to the root survives. This is *logical*
completeness — "have all the derivation paths to the conclusion been
cut?" — expressed via `:要求 (遮断 前提→ルート)`.

- The complete rebuttal severs `r1`, `r2`, and `r3` → no path survives →
  **accept**.
- Removing `(攻撃 s3 掘り崩し r3)` leaves `r3` in place → the path
  `競合参入 →r3→ 撤退判断` survives → **reject** (`thesis.severing-survives`),
  and that surviving path is the counterexample trace.

### 被覆 (coverage)

> Every relation of the target has at least one attack mapped onto it.

```
accept  ⟺ every target relation's name appears as some attack's target
```

As a modal formula this is **`[U](edge → attacked)`** — universally, each
edge is attacked. This is *checklist* completeness — "did the rebuttal
touch every relation the opponent declared?" — expressed via
`:要求 (被覆 関係)`. Removing `s3` leaves `r3` unattacked → **reject**
(`thesis.coverage-gap`), naming the unattacked relation as the
counterexample.

A frame opts into whichever completeness property it needs via `:要求`
(omitting `:要求` records the `反論` edge in the structure-level attack
graph without demanding relation-level completeness).

### Why the straw man is rejected at compile time

Pass ③ (`verifyFrameAttacks.ts`) enforces **reference closure and attack
typing** on every `(攻撃 ...)` clause before `:要求` evaluation runs:

- If an attack names a target (`r9`) that the `:接続先` assertion never
  declared as its `:ルート` or one of its `関係`, compilation fails with
  `thesis.attack-unresolved`, listing the target assertion's actual root
  concept and declared relations. Attacking something the opponent did
  not declare is a compile error.
- If `反駁` targets a relation instead of `:ルート`, or `切り崩し` /
  `掘り崩し` targets `:ルート` instead of a relation, compilation fails
  with `thesis.attack-type-mismatch`.

## 2.3 生存判定 — Dung's grounded extension

Over an *attack graph of assertions* (nodes = `主張`, edges = `反論`
frames), pass ⑤ computes **Dung's grounded extension** by the standard
monotone characteristic-function fixpoint (`groundedExtension.ts`):

> An argument is *defended* by a set S when every argument that attacks it is
> itself attacked by S. Iteratively collect the defended arguments; the least
> fixpoint is the grounded (survivor) set.

For the 論争空間 example — `増税必要論`; `景気失速論` attacks `増税必要論`;
`外需回復論` attacks `景気失速論`:

- `外需回復論` is attacked by no one → it survives → it defeats
  `景気失速論` → the attack on `増税必要論` is neutralised →
  `増税必要論` survives.
- **survivors `{増税必要論, 外需回復論}`, defeated `{景気失速論}`** —
  returned on `CompiledThesis.surviving` in polynomial time.

## 2.4 The seven logics as modal families

Each logic corresponds to a modal family whose **frame condition is a
static check** in `verifyLogicFrame.ts`:

| Logic | Modal family | Conceptual frame condition | v1 static check (`verifyLogicFrame.ts`) |
| --- | --- | --- | --- |
| 因果的 | basic modal K (`⟨cause⟩`) | directedness | directedness + uniformity |
| 構成的 | mereological partial order | antisymmetric / acyclic containment | acyclicity (`thesis.cyclic-assertion`) |
| 時間的 | **GL (Löb)** / CTL on a DAG | transitive + converse-well-founded + time order | acyclicity + `:時点` monotonicity (`thesis.time-not-monotonic`) |
| 推移的 | PDL (`α;β`, `α∪β`, `α*`) | transition typing, `*` path checks | directedness + uniformity (no extra structural rejection in v1) |
| 移動的 | flow / dynamic conservation | supply/receipt balance | internal-node `:量` conservation with `:変換` escape (`thesis.transfer-imbalance`) |
| 勾配的 | graded / metric modality (`◇_{≥k}`) | numeric attributes, unit coherence | directedness + uniformity (no extra structural rejection in v1) |
| 演繹的 | propositional core | boolean coherence, contradiction | directedness + uniformity (no extra structural rejection in v1) |

Across all seven logics, concepts carrying `:種` are also checked for
**sort exclusivity** (`thesis.unknown-sort`, `thesis.sort-mixed`).

"A relation continuous under a uniform rule" (the metamodel's definition of a
`主張`) reads in PDL as `⟨L*⟩` — single-modality iterated reachability — so
the "trail = regular-expression path" intuition becomes a formula directly.

## 2.5 The safety valve: declaration buys decidability

The complexity guard is **declarationism**. Asking "does a complete rebuttal
or analogy *exist*?" collapses into subgraph-homomorphism search (NP-hard)
the moment it is posed. Because every correspondence (`攻撃`, `対応`, `問題`,
`部分`) is *declared by the writer* and only *checked* by the compiler, and
every property stays within finite-model checking, every pass runs in
polynomial time. Every rejection returns a ranged, human-readable
counterexample (`SemDiagnostic`, plgg-ir's universal diagnostic shape),
which feeds directly into the "declare → check → repair counterexample"
loop.

---

## See also

- [The plgg-ir-thesis Guide](thesis-guide.md) — concise reference for all
  five verification passes and the 13-case acceptance catalog.
- [A runnable formal-proof worked example](proof-example.md) — the
  `npm run prove` command and its verified output (`accept` +
  counterexample traces).
- [The plgg-ir Guide](guide.md) — the three-layer family (syntax → language
  → dialect) the Thesis dialect rides on.
- The strategy book:
  [概念メタモデル](https://strategy.qmu.dev/metamodel) ·
  [形式意味論](https://strategy.qmu.dev/metamodel-semantics) ·
  [なぜ DSL か](https://strategy.qmu.dev/metamodel-dsl).
