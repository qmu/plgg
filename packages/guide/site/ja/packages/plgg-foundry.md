# plgg-foundry

あらかじめ用意した操作群の組み合わせとして LLM に実行計画を組み立てさせ、その計画を実行するライブラリです。LLM に任意のコードを書かせるのではなく、許可した操作の範囲内だけで安全にタスクを処理させたいときに使います。

```plgg-flow
node Req at -128 -98 label "依頼文"
node Ops at 0 -170 label "Foundry（操作の一覧）"
node Llm at 0 -98 label "LLM"
node Plan at 0 -26 label "Alignment（構造化出力の計画）"
node Run at 0 46 label "計画の実行"
node Proc at 200 46 label "processor"
node Sw at 200 160 label "switcher"
node Pack at 200 -26 label "packer"
node Out at 328 -26 label "結果"
Req -> Llm
Ops -> Llm
Llm -> Plan
Plan -> Run step
Run -> Proc
Run -> Sw
Sw -> Proc "真 / 偽"
Proc -> Pack
Pack -> Out
```

LLM が担当するのは、`Foundry` に登録された操作だけを使って実行計画 `Alignment` を構造化出力として生成するところまでです。計画の検証と各ステップ（`processor`・`switcher`・`packer`）の実行は決定的なコードが進めます。

## インストール

```sh
npm install plgg-foundry plgg plgg-kit
```

## 使い方

利用可能な操作の集合を *Foundry* と呼びます。依頼文を受け取ると、LLM が Foundry 内の操作を組み合わせた実行計画（*Alignment*）を JSON で出力し、ランタイムがその計画どおりに操作を実行します。

### 操作を定義する

登録できる要素には次の 3 種類があります。

- `makeProcessor`：入力値を受け取って加工した値を返す処理
- `makeSwitcher`：条件を判定し、真偽に応じて次のステップを分岐する処理
- `makePacker`：最終的に呼び出し元へ返す出力スキーマの定義

`arguments` と `returns` には入出力の型情報を記述します。LLM は `explainFoundry` が生成するこの仕様説明を読んで計画を立てます。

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

### 計画を検証して操作を呼び出す

計画は LLM の構造化出力として返される JSON です。`asAlignment` はその JSON を検証して型付きの `Alignment` に変換します。以下の計画では、レジスター `r0` に文字列を代入し、`to-upper` の出力を `r1` に格納して、最後に `r1` を `answer` として返します。

`findProcessor` は計画内の `action` 名から対応する操作を検索します。ここでは LLM を呼び出さずに、計画の検証と 1 ステップ分の実行を確認しています。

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

// LLM に渡される Foundry の仕様説明
assert.ok(
  explainFoundry(textFoundry).includes("to-upper"),
);
```

未登録の操作名を `findProcessor` に渡した場合は `Err` が返ります。

### LLM による計画生成と自動実行について

リポジトリ内部には、依頼文から計画を生成して実行する一連のユースケース（`blueprint`・`operate` など）が実装されていますが、現在のバージョンではパッケージのルートエントリーポイント（`plgg-foundry`）からはエクスポートされていません。また、計画生成時には API キーを用いて LLM の構造化出力を呼び出します。

## 主な API

| 名前 | 内容 |
| --- | --- |
| `makeFoundry` | 操作群から `Foundry` を作成（`provider` 省略時は `openai("gpt-5.1")`） |
| `makeProcessor` | 値を変換する操作の定義 |
| `makeSwitcher` | 条件分岐を行う操作の定義 |
| `makePacker` | 最終出力スキーマの定義 |
| `findProcessor` / `findSwitcher` | 名前による操作の検索 |
| `asAlignment` / `asOrder` | 実行計画と依頼データのキャスター |
| `explainFoundry` | LLM のプロンプトに渡す `Foundry` 仕様の Markdown 文字列を生成 |
| `findIngress` / `findOperations` / `findEgress` | 計画の開始点・操作列・終了点の取得 |
| `Foundry` / `Alignment` / `Medium` / `Order` | `Foundry`・実行計画・実行コンテキスト・依頼の型 |

## 注意

- 実験的なパッケージです。公開 API は変更されることがあります。
- 計画生成には LLM を呼び出します。既定のプロバイダーは OpenAI（`openai("gpt-5.1")`）で、API キーが必要です。
- 計画生成・実行ランナー（`blueprint`・`operate` など）は、現在のバージョンではパッケージのエントリーポイントから公開されていません。
- 1 回の実行あたりのステップ数には上限があります（既定値は 10、`maxOperationLimit` で変更可能）。

## 関連

- [plgg-kit](/packages/plgg-kit/)
- [plgg-mcp](/packages/plgg-mcp/)
- [plgg-token-metering](/packages/plgg-token-metering/)
