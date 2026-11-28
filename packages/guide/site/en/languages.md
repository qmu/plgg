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

const unfinished = source.slice(0, -1);
const syntax = compileDiagram(unfinished);
assert.ok(isErr(syntax));
assert.equal(syntax.content[0]?.code, "diagram.syntax");
assert.equal(syntax.content[0]?.range.start.offset, unfinished.length);
assert.ok(isOk(compileDiagram(unfinished + "}")));

assert.deepEqual(
  inspect(source.replace("log.append", "audit.append")),
  [["diagram.reference", "audit"]],
);
assert.deepEqual(
  inspect(
    source.replace("log.append", "log.add"),
  ),
  [["diagram.reference", "add"]],
);
const mismatch = source.replace("in append: Entry", "in append: Count");
assert.deepEqual(inspect(mismatch), [["diagram.payload", "append"]]);
const repaired = compileDiagram(
  mismatch.replace("out send: Entry", "out send: Count"),
);
assert.ok(isOk(repaired));
assert.equal(repaired.content.edges.length, 1);
```

Removing the closing brace puts the syntax diagnostic at the end of the input. Restore the brace there and the diagram compiles. The next two edits produce the same code, `diagram.reference`. Slice the input at the diagnostic range to tell a missing node (`audit`) from a missing input port (`add` on `log`).

A `diagram.payload` diagnostic means both ports resolved. If the wire should carry a count, change the sender to `Count` too. The last check confirms that the repaired graph contains one edge.

On success the `ir` field describes the same diagram as S-expressions. The first assertions compile it again and compare the results. When a line disappears after an edit, check compilation first. Once the graph exists, investigate `plgg-flow` for node and edge rendering or `plgg-board` for projection onto the screen. The plgg-flow-example gallery lets you compare a manuscript with its interactive diagram. [Diagram gallery](https://plgg-flow.qmu.co.jp/en/)

## Identify the layer reporting the error

For the brace notation above, the diagram parser builds S-expressions that retain positions in the original text. Individual `plgg-parser` rules can consume a prefix, so the diagram parser also checks for leftover text after the closing brace. If the first non-whitespace character is `(`, `plgg-ir-syntax` reads the input directly as S-expressions. Both paths pass the resulting forms to the same `plgg-ir-language` analysis for diagram names and types. In the `plgg-ir-manifest` dialect, for example, an existing field can still be unavailable to a view if the query did not load the relation leading to it. [Manifest checks](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-ir-manifest/README.md)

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
