# plgg-mcp

The foundation for building MCP (Model Context Protocol) servers: a typed tool registry, JSON-RPC 2.0 parsing and serialization, and a stdio server. Use it when you want an AI agent to call your own tools.

```plgg-flow
node Agent at -220 -170 label "AI agent"
node Stdio at -220 -60 label "stdio server"
node Frame at -220 30 label "handleFrame"
node Disp at -220 120 label "dispatchMcp"
node Init at -44 -60 label "initialize"
node List at -44 30 label "tools/list"
node Call at -44 120 label "tools/call"
node Tool at 176 120 label "Tool.call"
node Res at 176 30 label "textResult / errorResult"
Agent -> Stdio "JSON line"
Stdio -> Frame
Frame -> Disp step
Disp -> Init
Disp -> List
Disp -> Call
Call -> Tool "by name"
Tool -> Res
```

Read the left column from the top down, then rightward: it shows which functions one line from the agent passes through before it reaches a tool. Only the stdio server does I/O; everything from `handleFrame` onward is a pure function.

## Install

```sh
npm install plgg-mcp plgg
```

## Usage

### Register a tool and answer requests

A tool is a value with a name, a description, a JSON Schema for its input, and a `call` function. `call` validates the arguments itself and returns a failure as an `errorResult`. It never throws.

`dispatchMcp` takes the tool list and server info and returns a function that answers `initialize`, `tools/list`, and `tools/call`. `handleFrame` wraps it: it takes one line of JSON and returns the reply string as an `Option`. No I/O is involved, so you can run it directly.

```ts
import assert from "node:assert/strict";
import { asNum, asObj, cast, forProp, getOr, matchResult, ok, pipe
} from "plgg";
import { type ServerInfo, type Tool, dispatchMcp, errorResult,
  handleFrame, textResult } from "plgg-mcp";

const addTool: Tool = {
  name: "add",
  description: "Adds two numbers",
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
            errorResult("a and b must be numbers"),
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

Malformed JSON gets an error reply with a `null` id. A notification (no `id`) gets no reply (`None`).

### Run over stdio

Pass the same tool list to `runStdioServer` and you get an MCP server that reads one line at a time from stdin and answers on stdout. MCP clients such as Claude Code launch it. It takes over the process's I/O, so it is not run here.

```text
// server.ts
import { runStdioServer } from "plgg-mcp";

runStdioServer([addTool], {
  name: "calculator",
  version: "1.0.0",
});
```

## Main API

| Name | Description |
| --- | --- |
| `Tool` | A tool: `name`, `description`, `inputSchema`, `call`. |
| `ToolRegistry` | The array of tools a server exposes. |
| `ServerInfo` | Server name and version reported at `initialize`. |
| `ToolResult` | A tool result: text blocks and an `isError` flag. |
| `textResult` / `errorResult` | Build a success or failure `ToolResult`. |
| `dispatchMcp` | Build a function that answers MCP methods from a tool list. |
| `PROTOCOL_VERSION` | The MCP protocol revision spoken (`2024-11-05`). |
| `handleFrame` | Take one line of JSON; return the reply string as an `Option`. |
| `parseRequest` / `serializeResponse` | Parse a JSON-RPC 2.0 request; serialize a response. |
| `rpcOk` / `rpcErr` / `rpcError` | Build JSON-RPC responses and errors. |
| Error codes | `PARSE_ERROR`, `INVALID_REQUEST`, `METHOD_NOT_FOUND`, `INVALID_PARAMS`, `INTERNAL_ERROR`. |
| `runStdioServer` | Start an MCP server over stdio. |

## Notes

- Experimental. The public API may change.
- The only runtime dependency is `plgg`. It has no storage and no built-in tools; the consumer decides which tools to register.
- Content tools such as article search live in [plgg-cms](/packages/plgg-cms/).

## Related

- [plgg-cms](/packages/plgg-cms/)
- [plgg-foundry](/packages/plgg-foundry/)
