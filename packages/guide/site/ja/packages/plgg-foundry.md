# plgg-foundry

用意した操作の組み合わせとして、LLM に実行計画を作らせて実行するライブラリです。LLM にコードを書かせず、決めた操作の範囲だけで依頼をこなさせたいときに使います。

```plgg-flow
node Req at -180 -150 label "依頼文"
node Ops at -180 -60 label "Foundry（操作の一覧）"
node Llm at 0 -105 label "LLM"
node Plan at 180 -105 label "Alignment（計画）"
node Run at -180 40 label "runFoundry"
node Proc at 0 40 label "processor"
node Sw at 0 130 label "switcher"
node Pack at 150 40 label "packer"
node Out at 260 40 label "結果"
Req -> Llm
Ops -> Llm "説明を渡す"
Llm -> Plan "構造化出力"
Plan -> Run "asAlignment" step
Run -> Proc
Run -> Sw
Sw -> Proc "真 / 偽"
Proc -> Pack
Pack -> Out
```

LLM が決めるのは上の段の右にある計画だけです。計画が使えるのは左の Foundry に登録した操作だけで、下の段の実行はコードが一段ずつ進めます。

## インストール

```sh
npm install plgg-foundry plgg plgg-kit
```

## 使い方

使える操作の集まりを *Foundry* と呼びます。依頼文を受け取ると、LLM が Foundry の中の操作を並べた実行計画（*Alignment*）を構造化出力として返し、その計画どおりに操作を実行します。LLM が選べるのは、用意した操作だけです。

### 操作を定義する

操作には 3 種類あります。

- `makeProcessor`：値を受け取って値を返す処理。
- `makeSwitcher`：条件を調べ、真と偽で次の操作を分ける処理。
- `makePacker`：最後に返す結果の形。

`arguments` と `returns` には、受け取る値と返す値の型を書きます。LLM はこの説明を読んで計画を立てます。

### `plgg-foundry-text.ts`

```ts
import { makeFoundry, makePacker, makeProcessor } from "plgg-foundry";

export const textFoundry = makeFoundry({
  description: "テキストを加工する Foundry",
  apparatuses: [
    makeProcessor({
      name: "to-upper",
      description: "テキストを大文字にします",
      arguments: { text: { type: "string" } },
      returns: { result: { type: "string" } },
      fn: (medium) => {
        const text = medium.params["text"];
        return {
          result:
            typeof text === "string"
              ? text.toUpperCase()
              : "",
        };
      },
    }),
    makePacker({
      answer: { type: "string" },
    }),
  ],
});
```

### 計画を確かめる

計画は、LLM の構造化出力として返る JSON です。`asAlignment` はそれを検証して `Alignment` に変えます。次の計画は、レジスター `r0` に値を入れ、`to-upper` の結果を `r1` に置き、`r1` を `answer` として返します。

`findProcessor` は計画の `action` に書かれた名前から操作を探します。実行時には、計画の `input` に従って値が `medium.params` に入り、操作の `fn` が呼ばれます。ここでは LLM なしで、その 1 段だけを手で動かします。

```ts
import assert from "node:assert/strict";
import { isOk } from "plgg";
import { asAlignment, explainFoundry, findProcessor } from "plgg-foundry";
import { textFoundry } from "./plgg-foundry-text.ts";

const alignment = asAlignment({
  analysis: "hello を大文字にする",
  ingress: { type: "ingress", next: "set-text" },
  operations: [
    {
      type: "assign",
      name: "set-text",
      address: "r0",
      value: "hello",
      next: "upper",
    },
    {
      type: "process",
      name: "upper",
      action: "to-upper",
      input: [{ variableName: "text", address: "r0" }],
      output: [
        { variableName: "result", address: "r1" },
      ],
      next: "egress",
    },
  ],
  egress: {
    type: "egress",
    result: [{ name: "answer", address: "r1" }],
  },
});
assert.ok(isOk(alignment));

const processor = findProcessor(
  textFoundry,
  "to-upper",
);
assert.ok(isOk(processor));
if (isOk(alignment) && isOk(processor)) {
  const output = await processor.content.content.fn({
    alignment: alignment.content,
    params: { text: "hello" },
  });
  assert.deepEqual(output, { result: "HELLO" });
}

// LLM に渡す Foundry の説明
assert.ok(
  explainFoundry(textFoundry).includes("to-upper"),
);
```

存在しない操作名を `findProcessor` に渡すと `Err` が返ります。

### LLM に計画を作らせる

リポジトリのソースには、依頼文から計画を作らせて実行する `runFoundry`、計画だけを作る `blueprint`、計画を実行する `operate` があります。ただし、現在のパッケージの入口（`plgg-foundry`）からは公開されていません。また、これらは OpenAI の構造化出力を呼ぶため、API キーが必要です。

## 主な API

| 名前 | 内容 |
| --- | --- |
| `makeFoundry` | 操作の集まりから Foundry を作ります。`provider` を省くと `openai("gpt-5.1")`。 |
| `makeProcessor` | 値を加工する操作を作ります。 |
| `makeSwitcher` | 条件で分岐する操作を作ります。 |
| `makePacker` | 最後に返す結果の形を決めます。 |
| `findProcessor` / `findSwitcher` | 名前から操作を探します。 |
| `asAlignment` / `asOrder` | 値を計画と依頼に検証して変換します。 |
| `explainFoundry` | LLM に渡す、Foundry の説明の Markdown を作ります。 |
| `findIngress` / `findOperations` / `findEgress` | 計画の入口、操作、出口を取り出します。 |
| `Foundry` / `Alignment` / `Medium` / `Order` | Foundry、計画、実行中の値、依頼の型。 |

## 注意

- 実験的なパッケージです。公開 API は変わることがあります。
- 計画を作る部分は LLM を呼びます。既定のプロバイダーは OpenAI（`openai("gpt-5.1")`）で、API キーが必要です。
- `runFoundry`・`blueprint`・`operate` は、現在の版ではパッケージの入口から公開されていません。
- 1 回の実行で行う操作の数には上限があります（既定は 10。`maxOperationLimit` で変えられます）。

## 関連

- [plgg-mcp](/packages/plgg-mcp/)
- [plgg-token-metering](/packages/plgg-token-metering/)
