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

一つ目の変更では `log` は存在し、見つからないのはその入力ポート `add` だけです。診断の開始位置と終了位置で原稿を切り出すと、その三文字を選択できます。二つ目ではポートが見つかっているため、名前を直しても解決しません。送る側の `Entry` と受ける側の `Count` のどちらを変更するか、受け渡したいデータで決めます。

成功時の `ir` は同じ図を S 式で表したものです。もう一度コンパイルして同じ結果になることを例の前半で確認しています。編集後に線が消えた場合は、まず新しい原稿がコンパイルできたかを調べます。成功して初めて、節点と辺を表示する `plgg-flow` や、空間上の点を画面に投影する `plgg-board` の問題として調べられます。plgg-flow-example では原稿と表示を並べて操作できます。[図の作例集](https://plgg-flow.qmu.co.jp/)

## どの段階の診断かを読む

`plgg-parser` の小さな規則は、先頭が読めれば残りを次の規則に渡せます。入力全体が正しいという判定には末尾の確認も必要です。その上の `plgg-ir-syntax` は S 式を位置付きの構文木にします。対応する閉じ括弧がない場合はここで止まります。構文木ができると、`plgg-ir-language` と各言語の規則で名前の解決や型の検査ができます。たとえばドメイン宣言を扱う `plgg-ir-manifest` では、画面に出したい項目が定義済みでも、クエリがその関連を読み込んでいなければ診断が出ます。[Manifest の検査項目](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-ir-manifest/README.md)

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
