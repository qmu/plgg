# 図の構文・参照・型を検査する

図をテキストで定義すると、見た目を確かめる前に接続の誤りを見つけられます。「接続先が書かれていない」「名前はあるが入力ポートが違う」「ポートは両方あるが受け渡す型が違う」では、直す箇所が違います。`plgg-ir-diagram` の診断から、原稿のどこを直せばよいか取り出してみます。

## 宣言より前から名前を参照する

この図は送信元と受信先を線で結びます。接続を先に、ポートの宣言を後に書いています。コンパイラーは図全体の名前を集めてから参照を調べるため、この順序でも、ポートと型が合えば成功します。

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

末尾の `}` を消すと、構文診断の位置は入力の末尾を指します。そこに括弧を戻すと図を読めます。次の二つはどちらも `diagram.reference` です。診断の範囲で原稿を切り出すと、宣言を見直す箇所が `audit` という節点なのか、`log` の `add` という入力ポートなのかが分かります。

`diagram.payload` が出た場合は両方のポートが見つかっています。件数を送りたいなら、送信側の宣言も `Count` に変えます。最後の検査は型をそろえた後の図に辺が一本あることを確認します。

成功時の `ir` は同じ図を S 式で表したものです。もう一度コンパイルして同じ結果になることを例の前半で確認しています。編集後に線が消えた場合は、まず新しい原稿がコンパイルできたかを調べます。成功して初めて、節点と辺を表示する `plgg-flow` や、空間上の点を画面に投影する `plgg-board` の問題として調べられます。plgg-flow-example では原稿と表示を並べて操作できます。[図の作例集](https://plgg-flow.qmu.co.jp/)

## どの段階の診断かを読む

先ほどの波括弧で書いた原稿は、図専用のパーサーが末尾まで読んで、元の位置情報を持つ S 式に変換します。`plgg-parser` の個々の規則は入力の先頭だけでも読めるため、図を閉じた後に余計な文字がないかも調べています。先頭の空白を除いて `(` から始まる原稿は、`plgg-ir-syntax` が直接 S 式として読みます。どちらの表記でも、読み取りに成功した式を `plgg-ir-language` の共通処理に渡し、図の名前と型を検査します。たとえばドメイン宣言を扱う `plgg-ir-manifest` では、画面に出したい項目が定義済みでも、クエリがその関連を読み込んでいなければ診断が出ます。[Manifest の検査項目](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-ir-manifest/README.md)

同じ S 式を使う `plgg-ir-thesis` は、主張とその関係を扱います。参照する名前がすべて存在しても、反論に抜けがあることはあります。次は `plgg-ir-thesis-proof` が用意する二つの原稿を使い、反論によって前提から結論に至る経路をすべて断てるかを調べます。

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

二つ目の原稿では一つの攻撃関係を外したため、`r3` を通る経路が残ります。報告された経路は「すべて断てた」という条件への反例です。ここで確かめたのは宣言した関係の性質で、主張した文章が事実かどうかは別の問いです。
