# plgg-mcp

MCP（Model Context Protocol）サーバーを構築するための基盤パッケージです。型付きのツール登録、JSON-RPC 2.0 メッセージの読み書き、標準入出力（stdio）サーバーを提供します。AI エージェントに独自のツールを公開したいときに使います。

```plgg-flow
node Agent at -220 -170 label "AI エージェント"
node Stdio at -220 -60 label "stdio サーバー"
node Frame at -220 30 label "handleFrame"
node Disp at -220 120 label "dispatchMcp"
node Init at -44 -60 label "initialize"
node List at -44 30 label "tools/list"
node Call at -44 120 label "tools/call"
node Tool at 176 120 label "Tool.call"
node Res at 176 30 label "textResult / errorResult"
Agent -> Stdio "1 行の JSON"
Stdio -> Frame
Frame -> Disp step
Disp -> Init
Disp -> List
Disp -> Call
Call -> Tool "名前で検索"
Tool -> Res
```

AI エージェントから届く 1 行ずつの JSON-RPC メッセージは `handleFrame` で解析され、`dispatchMcp` が `initialize`・`tools/list`・`tools/call` へ振り分けます。入出力を伴うのは外側の stdio サーバーだけで、`handleFrame` から先はすべてテストしやすい純粋関数です。

## インストール

```sh
npm install plgg-mcp plgg
```

## 使い方

### ツールを登録して応答を確かめる

各ツールは名前、説明、入力の JSON Schema、実行関数 `call` からなるデータです。`call` は受け取った `unknown` の引数をキャスターで検証し、失敗時は `errorResult` を返します。

`dispatchMcp` はツール配列とサーバー情報から MCP メソッドのディスパッチャーを作ります。`handleFrame` はそれを受け取り、1 行の JSON 文字列を入力として応答文字列を `Option` で返します。I/O を含まないため、そのままテストコードから呼び出して検証できます。

```ts
import assert from "node:assert/strict";
import { asNum, asObj, cast, forProp, getOr, matchResult, ok, pipe
} from "plgg";
import { type ServerInfo, type Tool, dispatchMcp, errorResult,
  handleFrame, textResult } from "plgg-mcp";

const addTool: Tool = {
  name: "add",
  description: "2 つの数値を足します",
  inputSchema: {
    type: "object",
    properties: {
      a: { type: "number" },
      b: { type: "number" },
    },
    required: ["a", "b"],
  },
  call: async (args) =>
    ok(
      pipe(
        cast(
          args,
          asObj,
          forProp("a", asNum),
          forProp("b", asNum),
        ),
        matchResult(
          () =>
            errorResult(
              "a と b は数値である必要があります",
            ),
          ({ a, b }) => textResult(String(a + b)),
        ),
      ),
    ),
};

const server: ServerInfo = {
  name: "calculator",
  version: "1.0.0",
};

const handle = handleFrame(
  dispatchMcp([addTool], server),
);

const listed = pipe(
  await handle(
    '{"jsonrpc":"2.0","id":1,"method":"tools/list"}',
  ),
  getOr(""),
);
assert.ok(listed.includes('"name":"add"'));

const called = pipe(
  await handle(
    '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"add","arguments":{"a":2,"b":3}}}',
  ),
  getOr(""),
);
assert.ok(called.includes('"text":"5"'));

const invalid = pipe(
  await handle(
    '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"add","arguments":{"a":"two"}}}',
  ),
  getOr(""),
);
assert.ok(invalid.includes('"isError":true'));
```

不正な JSON には `id` が `null` の JSON-RPC エラーを返し、`id` を持たない通知（notification）には応答を返しません（`None`）。

### 標準入出力（stdio）サーバーとして起動する

同じツール配列を `runStdioServer` に渡すと、標準入力から 1 行ずつ読み取って標準出力に応答を書き出す MCP サーバーになります。Claude Code などの MCP クライアントからサブプロセスとして起動する用途に使います（プロセスの標準入出力を占有するため、以下のコードは参照例として記載しています）。

```text
// server.ts
import { runStdioServer } from "plgg-mcp";

runStdioServer([addTool], {
  name: "calculator",
  version: "1.0.0",
});
```

## 主な API

| 名前 | 内容 |
| --- | --- |
| `Tool` | ツール定義の型（`name`・`description`・`inputSchema`・`call`） |
| `ToolRegistry` | サーバーに登録する `Tool` の配列型 |
| `ServerInfo` | `initialize` 応答に含めるサーバー名とバージョン |
| `ToolResult` | ツール実行結果の型（テキスト配列と `isError`） |
| `textResult` / `errorResult` | 成功時・失敗時の `ToolResult` を生成 |
| `dispatchMcp` | ツール一覧から MCP メソッドに応答するディスパッチャーを生成 |
| `PROTOCOL_VERSION` | 対応する MCP プロトコルのバージョン（`2024-11-05`） |
| `handleFrame` | 1 行の JSON-RPC 文字列を処理し、応答文字列を `Option` で返却 |
| `parseRequest` / `serializeResponse` | JSON-RPC 2.0 リクエストの解析とレスポンスのシリアライズ |
| `rpcOk` / `rpcErr` / `rpcError` | JSON-RPC レスポンスおよびエラーオブジェクトの生成 |
| `PARSE_ERROR` などのエラーコード | `PARSE_ERROR`・`INVALID_REQUEST`・`METHOD_NOT_FOUND`・`INVALID_PARAMS`・`INTERNAL_ERROR` |
| `runStdioServer` | 標準入出力で待ち受ける MCP サーバーの起動 |

## 注意

- 実験的なパッケージです。公開 API は変更されることがあります。
- 実行時の依存は `plgg` のみです。ストレージや組み込みツールは持たず、公開するツールはすべて利用者側で定義します。
- ドキュメント検索などコンテンツ配信向けの組み込み MCP ツールは [plgg-cms](/packages/plgg-cms/) が提供しています。

## 関連

- [plgg-cms](/packages/plgg-cms/)
- [plgg-foundry](/packages/plgg-foundry/)
