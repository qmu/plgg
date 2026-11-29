# plgg-mcp

MCP（Model Context Protocol）のサーバーを作るための土台です。型付きのツール登録、JSON-RPC 2.0 の読み書き、標準入出力のサーバーを提供します。AI のエージェントに自分のツールを使わせたいときに使います。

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
Call -> Tool "名前で引く"
Tool -> Res
```

左の列を上から下へ、そこから右へ読みます。エージェントの 1 行がどの関数を通って道具の呼び出しに届くかを示しています。I/O を持つのは stdio サーバーだけで、`handleFrame` から先は純粋な関数です。

## インストール

```sh
npm install plgg-mcp plgg
```

## 使い方

### ツールを登録して応答する

ツールは名前、説明、入力の JSON Schema、処理の `call` からなる値です。`call` は受け取った引数を自分で検証し、失敗は `errorResult` として返します。例外は投げません。

`dispatchMcp` はツールの一覧とサーバー情報から、`initialize`・`tools/list`・`tools/call` に答える関数を作ります。`handleFrame` はそれを包み、JSON の文字列を 1 行受け取って、返す文字列を `Option` で返します。入出力を含まないので、そのまま実行して確かめられます。

```ts
import assert from "node:assert/strict";
import { asNum, asObj, cast, forProp, getOr, matchResult, ok, pipe
} from "plgg";
import { type ServerInfo, type Tool, dispatchMcp, errorResult,
  handleFrame, textResult } from "plgg-mcp";

const addTool: Tool = {
  name: "add",
  description: "2 つの数を足します",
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
              "a と b は数である必要があります",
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

壊れた JSON には `id` が `null` のエラーを返します。`id` のない通知には何も返しません（`None`）。

### 標準入出力で動かす

同じツールの一覧を `runStdioServer` に渡すと、標準入力から 1 行ずつ読み、標準出力に答える MCP サーバーになります。Claude Code などの MCP クライアントから起動して使います。プロセスが入出力を占有するので、ここでは実行しません。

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
| `Tool` | ツールの型。`name`・`description`・`inputSchema`・`call`。 |
| `ToolRegistry` | サーバーが持つツールの配列。 |
| `ServerInfo` | `initialize` で返すサーバー名とバージョン。 |
| `ToolResult` | ツールの結果。テキストの並びと `isError`。 |
| `textResult` / `errorResult` | 成功と失敗の `ToolResult` を作ります。 |
| `dispatchMcp` | ツールの一覧から、MCP のメソッドに答える関数を作ります。 |
| `PROTOCOL_VERSION` | 対応する MCP のプロトコルの版（`2024-11-05`）。 |
| `handleFrame` | 1 行の JSON を受け取り、返す文字列を `Option` で返します。 |
| `parseRequest` / `serializeResponse` | JSON-RPC 2.0 の要求の解析と、応答の文字列化。 |
| `rpcOk` / `rpcErr` / `rpcError` | JSON-RPC の応答とエラーを作ります。 |
| `PARSE_ERROR` などのエラーコード | `PARSE_ERROR`・`INVALID_REQUEST`・`METHOD_NOT_FOUND`・`INVALID_PARAMS`・`INTERNAL_ERROR`。 |
| `runStdioServer` | 標準入出力で動く MCP サーバーを起動します。 |

## 注意

- 実験的なパッケージです。公開 API は変わることがあります。
- 実行時の依存は `plgg` だけです。データの保存先も、決まったツールも持ちません。どのツールを持つかは使う側が決めます。
- 記事の検索などのコンテンツ用のツールは [plgg-cms](/packages/plgg-cms/) にあります。

## 関連

- [plgg-cms](/packages/plgg-cms/)
- [plgg-foundry](/packages/plgg-foundry/)
