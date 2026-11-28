# 図の構文、接続先の名前、ポートの型を検査する

図をテキストで定義しておくと、画面に線を描く前に接続の誤りを見つけられます。たとえば、接続先の節点を宣言し忘れたときと、節点はあるのに入力ポートの名前を書き間違えたときでは、直す場所が違います。両方のポートがあっても、送る値と受け取る値の型が違えば線で結べません。`plgg-ir-diagram` が返すエラーの種類と位置を使って、原稿のどの箇所を直すか調べます。

## 図の接続先をポートの宣言より先に書く

この図には `reader` と `log` という二つの節点があります。先に `reader.send -> log.append` と書いて送信元と受信先を結び、その下で各節点のポートを宣言します。コンパイラーは図全体から名前を集めてから接続を調べるので、後ろで宣言したポートも参照できます。この例では、接続に使った名前が宣言と一致し、送る値と受け取る値の型も合っているので、そのままコンパイルできます。

次のテストでは、まずこの図をそのままコンパイルします。続いて閉じ括弧を消したり、接続先を書き換えたりして、どんなエラーが原稿のどこに出るかを比べます。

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

末尾の `}` を消すと、コンパイラーは `diagram.syntax` を返し、入力の末尾をエラーの位置として示します。そこに閉じ括弧を書き足せば、図を最後まで読み取れます。

接続先を `audit.append` に変えた場合と `log.add` に変えた場合は、どちらも `diagram.reference` になります。見分けるには、診断の `range` が指す範囲を原稿から抜き出します。前者で示されるのは `audit` なので、その名前の節点があるかを確かめます。後者で示されるのは `add` なので、`log` の入力ポートの宣言を見直します。

`diagram.payload` が出たときは、どちらのポートも見つかっています。この例では受信側の型を件数を表す `Count` に変えたため、送信側の `Entry` と合わなくなりました。件数を送りたいなら、送信側の宣言も `Count` に直します。最後のテストでは、型をそろえてからもう一度コンパイルし、結果の `edges` に辺が一本あることを確かめています。

コンパイルに成功したときの `ir` は、同じ図を S 式で表したものです。例の冒頭では、この S 式をもう一度コンパイルしても同じ結果になることを確かめています。編集後に線が消えたときは、まず編集後の原稿をコンパイルできるか調べます。コンパイルが通ったら、`plgg-flow` が節点と辺を描く箇所や、`plgg-board` が空間上の点を画面に投影する箇所を調べます。plgg-flow-example では、原稿と表示を並べて操作できます。[図の作例集](https://plgg-flow.qmu.co.jp/)

## 構文の誤りと、宣言した内容の誤りを見分ける

波括弧で書いた図は、図専用のパーサーが原稿の末尾まで読み、元の原稿での位置を記録した S 式に変換します。`plgg-parser` の個々の規則は、入力の先頭の一部分を読んだだけでも成功することがあります。そのため、図の閉じ括弧を読んだあとに余分な文字が残っていないかも調べます。

先頭の空白を除いて `(` で始まる原稿は、`plgg-ir-syntax` が最初から S 式として読み取ります。どちらの書き方でも、読み取りに成功したあとは同じです。図のコンパイラーは、その式を `plgg-ir-language` の共通処理に渡して、名前やポートの型を検査します。

### 画面に必要なデータをクエリで読み込んでいるか

構文を読み取ったあとの検査項目は、何を宣言する言語かによって変わります。たとえば `plgg-ir-manifest` は、業務で扱うデータやその関係を宣言する言語です。画面に出したい項目を定義していても、クエリで必要な関連データを読み込んでいなければ、その項目は表示できません。`plgg-ir-manifest` はこの読み込み漏れを指摘します。[Manifest の検査項目](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-ir-manifest/README.md)

### 前提から結論に至る経路を反論ですべて断てたか

`plgg-ir-thesis` では、主張とその根拠のつながりを、同じ S 式で記述します。参照した名前がすべて定義されていても、反論で取り上げていない根拠が残っているかもしれません。次の例では `plgg-ir-thesis-proof` にある二つの原稿を比べ、前提から結論に至るすべての経路を反論で断てたかを調べます。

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

一つ目の原稿は、すべての経路を断てたので `accept` になります。二つ目では `r3` への反論を一つ外したため、「競合参入」から「撤退判断」に至る経路が残ります。出力された `競合参入 →r3→ 撤退判断` が、「すべての経路を断てた」という条件を満たさない具体例です。この検査の対象は、原稿の中でどの前提と結論がどう結ばれているかです。実際に競合が参入したかといった主張の真偽は、別に確かめる必要があります。
