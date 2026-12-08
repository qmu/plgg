# plgg-ir-thesis-proof

A runnable formal-proof example on the `plgg-ir` stack. It proves properties of arguments written in the concept-metamodel vocabulary (`主張` assertion / `関係` relation / `フレーム` frame / `攻撃` attack), printing `accept` for a valid argument and a ranged counterexample for a flawed one. Read it to see [plgg-ir-thesis](/packages/plgg-ir-thesis/) applied to concrete cases.

This package has no verifier of its own. It passes its example sources to `compileThesis` from [plgg-ir-thesis](/packages/plgg-ir-thesis/) and formats the results as a report. The lower layers, [plgg-ir-language](/packages/plgg-ir-language/) and [plgg-ir-syntax](/packages/plgg-ir-syntax/), are used through `plgg-ir-thesis`.

```text
plgg-ir-syntax ── plgg-ir-language ── plgg-ir-thesis ── plgg-ir-thesis-proof
```

> Experimental.

```plgg-flow
node Comp at -190 -120 label "COMPLETE_SEVERING"
node Doc at -190 -40 label "DOCTORED_COVERAGE"
node Deb at -190 60 label "Attack graph"
node Verdict at 30 -80 label "rebuttalVerdict"
node Compile at 250 -80 label "compileThesis"
node Ground at 30 60 label "grounded extension"
node Lines at 250 60 label "Output lines"
Comp -> Verdict
Doc -> Verdict
Verdict -> Compile
Deb -> Ground
Compile -> Lines
Ground -> Lines
```

The left column holds the example sources this package carries. The top row judges rebuttals (examples such as `COMPLETE_SEVERING`); the bottom row is the debate's attack graph, whose surviving arguments form the grounded extension. `compileThesis` does the judging itself; this package only formats the results as output lines, each an accept or a counterexample.

## Install

```sh
npm install plgg plgg-ir-syntax plgg-ir-language plgg-ir-thesis plgg-ir-thesis-proof
```

## What it proves

- Rebuttal completeness (`撤退論` market-exit argument vs `継続論` stay-in-market argument)
  - Severing (`遮断`): after removing the attacked relations, no premise-to-root derivation path survives.
  - Coverage (`被覆`): every relation has a declared attack.
  - The complete rebuttal `継続論による反論` (rebuttal from the stay-in-market argument) is accepted. Removing one attack yields a counterexample: the surviving path `競合参入 →r3→ 撤退判断` (competitor entry `→r3→` exit decision) for severing, and the unattacked relation `r3` for coverage.
- Dung survival: computes the grounded extension of a debate space's (`論争空間`) attack graph.

## Usage

### Run a single verdict

The example sources are exported as constants. `rebuttalVerdict` judges one source and returns the output lines.

```ts
import assert from "node:assert/strict";
import { COMPLETE_SEVERING, DOCTORED_COVERAGE, rebuttalVerdict
} from "plgg-ir-thesis-proof";

assert.deepEqual(
  rebuttalVerdict("severing", COMPLETE_SEVERING),
  ["  severing: accept"],
);

assert.deepEqual(
  rebuttalVerdict("coverage", DOCTORED_COVERAGE),
  [
    "  coverage: REJECT",
    "      反例 (counterexample): 被覆 継続論による反論: unattacked r3 (relation r3 has no declared attack)",
  ],
);
```

### Run the survival check

`debateVerdict` compiles the `論争空間` (debate space) source and returns the surviving and defeated assertions (`増税必要論` pro-tax-hike argument and `外需回復論` external-demand-recovery argument survive; `景気失速論` economic-stall argument is defeated).

```ts
import assert from "node:assert/strict";
import { debateVerdict, 論争空間 } from "plgg-ir-thesis-proof";

assert.deepEqual(debateVerdict(論争空間), [
  "  survivors (生存): {増税必要論, 外需回復論}",
  "  defeated (敗退):  {景気失速論}",
]);
```

### Print the whole report

`proofReport()` returns every verdict as an array of lines. In the repository, this command prints the same report:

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

## Main API

| Name | Description |
| --- | --- |
| `proofReport()` | The whole proof report as lines. |
| `rebuttalVerdict(label, source)` | Judges rebuttal completeness: `accept`, or `REJECT` with counterexamples. |
| `debateVerdict(source)` | The survival verdict for a debate. |
| `COMPLETE_SEVERING` / `DOCTORED_SEVERING` | A complete rebuttal requiring severing, and one with an attack removed. |
| `COMPLETE_COVERAGE` / `DOCTORED_COVERAGE` | A complete rebuttal requiring coverage, and one with an attack removed. |
| `論争空間` | The debate-space source ("debate space") used for the survival check. |
| `proofVocabulary()` | The logic kinds and attack types the example uses. |

## Related

- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plgg-ir-language](/packages/plgg-ir-language/)
- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
