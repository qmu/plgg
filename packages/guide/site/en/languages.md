# Checking diagram syntax, references and types

A textual diagram lets you check a connection before drawing it. A missing destination, a mistyped port name, and two existing ports that carry incompatible types need different edits. The diagnostics from `plgg-ir-diagram` identify the part of the manuscript to change.

## Resolve a forward reference

This diagram connects a sender to a receiver. The connection comes before either port declaration. The compiler collects names across the diagram before checking references, so this order works when both ports and their types agree.

```ts
import assert from "node:assert/strict";
import { isErr, isOk } from "plgg";
import { compileDiagram } from "plgg-ir-diagram";

const source = [
  "diagram relay {",
  "  reader.send -> log.append",
  "  node reader { out send: Entry }",
  "  node log { in append: Entry }",
  "}",
].join("\n");

const graph = compileDiagram(source);
assert.ok(isOk(graph));
const again = compileDiagram(graph.content.ir);
assert.ok(isOk(again));
assert.deepEqual(again.content, graph.content);

const inspect = (edited: string) => {
  const result = compileDiagram(edited);
  assert.ok(isErr(result));
  return result.content.map((d) => [
    d.code,
    edited.slice(
      d.range.start.offset,
      d.range.end.offset,
    ),
  ]);
};

assert.deepEqual(
  inspect(
    source.replace("log.append", "log.add"),
  ),
  [["diagram.reference", "add"]],
);
assert.deepEqual(
  inspect(
    source.replace(
      "in append: Entry",
      "in append: Count",
    ),
  ),
  [["diagram.payload", "append"]],
);
```

In the first edit, `log` exists. Only its input port `add` is missing. Slicing the original text at the diagnostic offsets selects those three letters. In the second edit both ports exist. Renaming a reference would miss the problem. Decide whether the sender's `Entry` or the receiver's `Count` reflects the data they should exchange.

On success the `ir` field describes the same diagram as S-expressions. The first assertions compile it again and compare the results. When a line disappears after an edit, check compilation first. Once the graph exists, investigate `plgg-flow` for node and edge rendering or `plgg-board` for projection onto the screen. The plgg-flow-example gallery lets you compare a manuscript with its interactive diagram. [Diagram gallery](https://plgg-flow.qmu.co.jp/en/)

## Identify the layer reporting the error

A rule in `plgg-parser` can consume a prefix and leave the rest to another rule. Checking a whole input requires an end-of-input check. On top of this, `plgg-ir-syntax` builds a source-ranged tree for S-expressions. A missing closing parenthesis can stop parsing here. Once a tree exists, `plgg-ir-language` and a dialect can resolve names and check types. In the `plgg-ir-manifest` dialect, for example, an existing field can still be unavailable to a view if the query did not load the relation leading to it. [Manifest checks](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-ir-manifest/README.md)

Another dialect, `plgg-ir-thesis`, describes claims and their relationships. Even if every reference resolves, a rebuttal may leave a path from a premise to the conclusion intact. Run the two source documents from `plgg-ir-thesis-proof` through that test.

```ts
import assert from "node:assert/strict";
import {
  COMPLETE_SEVERING,
  DOCTORED_SEVERING,
  rebuttalVerdict,
} from "plgg-ir-thesis-proof";

const verdict = (source: string) =>
  rebuttalVerdict("cut", source).join("\n");

assert.match(
  verdict(COMPLETE_SEVERING),
  /accept/,
);
assert.match(
  verdict(DOCTORED_SEVERING),
  /競合参入 →r3→ 撤退判断/,
);
```

The second source removes one attack, leaving a path through `r3` from entry by a competitor to the decision to withdraw. That path is a counterexample to the claim that every derivation was cut. The verdict describes the declared relationships. Establishing the truth of the underlying premises requires other evidence.
