# plgg-mcp

Use plgg-mcp to publish your own tools and resources, or to call an existing MCP server. For `2026-07-28`, each request supplies its version and capabilities. Clients can start with `server/discover`. For `2025-11-25` and `2025-06-18`, the client first sends `initialize` and `notifications/initialized`. [MCP versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)

```sh
npm install plgg-mcp plgg
```

| Import          | What it provides                                                               |
| --------------- | ------------------------------------------------------------------------------ |
| `plgg-mcp`      | Portable tool and resource definitions, JSON-RPC codecs, and client operations |
| `plgg-mcp/web`  | A Fetch handler and a Streamable HTTP client                                   |
| `plgg-mcp/node` | Stdio serving and child-process connections on Node 24                         |

## Publish a tool

Save the example in `echo.ts` and compile it to an ES module. `defineTool` validates the arguments before the tool echoes them. Add more tools with `withTool` or attach resources with `withResource`.

```ts
import { isErr, ok, pipe } from "plgg";
import {
  asJsonObject,
  defineServer,
  defineTool,
  withTool,
} from "plgg-mcp";
import { serveStdio } from "plgg-mcp/node";

const echo = defineTool({
  descriptor: {
    name: "echo",
    inputSchema: { type: "object" },
    annotations: { readOnlyHint: true },
  },
  decode: asJsonObject,
  run: async (args) =>
    ok({
      content: [
        {
          type: "text",
          text: JSON.stringify(args),
        },
      ],
      structuredContent: args,
    }),
});

if (isErr(echo)) {
  console.error(echo.content);
  process.exitCode = 1;
} else {
  const server = pipe(
    defineServer({ name: "echo", version: "1" }),
    withTool(echo.content),
  );
  await serveStdio(server);
}
```

For HTTP, pass the same `server` to `toMcpFetch` and mount the resulting handler at `/mcp`. The host supplies permitted origins and credential checks. If you already use `runStdioServer`, import it from `plgg-mcp/node` in 0.2.0.

## Connect a client

Use `connectStdio` to launch the compiled echo server. `connectHttp(url)` and `connectInProcess(server)` give you the same client operations. `auto` tries modern discovery first and falls back to legacy when the peer requires it. Set `eraMode` to a version to pin the connection.

```ts
import { isErr } from "plgg";
import {
  callTool,
  close,
  listTools,
} from "plgg-mcp";
import { connectStdio } from "plgg-mcp/node";

const connected = await connectStdio("node", {
  args: ["./echo.js"],
  eraMode: "auto",
});
if (isErr(connected)) {
  console.error(connected.content);
} else {
  const client = connected.content;
  try {
    const tools = await listTools()(client);
    if (isErr(tools))
      console.error(tools.content);
    else if (
      tools.content.some(
        ({ name }) => name === "echo",
      )
    ) {
      const called = await callTool("echo", {
        message: "Hello",
      })(client);
      console.log(called);
    }
  } finally {
    await close(client);
  }
}
```

The client returns `Err` for protocol or transport failures. An `Ok` tool reply can still carry `isError: true` when execution fails. A successful reply can include `structuredContent` alongside text.

## Coverage

- **Must.** Modern discovery and both legacy handshakes, tool listing and calls, text and binary resources, resource template listing, JSON/SSE and stdio, header validation, bounded pagination, cancellation, cache hints and client input continuations. Authentication hooks let the host supply and verify credentials.
- **Optional.** Prompts, `{var}` resource templates, MCP Apps publishing, progress and logs scoped to a request, subscriptions, trace metadata, server input continuations with sealed state, protected-resource metadata and legacy session IDs.
- **Deferred.** Tasks, completions, split HTTP+SSE, legacy server-initiated roots/sampling/logging, URL-mode elicitation, MCP Apps hosting, automatic OAuth sign-in, full JSON Schema validation, SSE resumability and durable stores.

## Connect corpd and hrns

- **corpd calling plgg.** Use a fixed HTTPS endpoint and accept `2025-06-18` on `initialize`. Keep `tools/list` to one page, flag read-only tools with `readOnlyHint`, and return stable fields in `structuredContent` for corpd to check. Use JSON or SSE that ends after the reply.
- **plgg calling corpd.** Connect to corpd's `/mcp` with `eraMode: "2025-06-18"` and pass the caller's credentials with an `AuthProvider`. Use the tool list for the current grant.
- **plgg calling hrns.** Launch `hrns mcp --root <dir> --read-only` with `connectStdio` in `auto` mode, then use `read` with a path relative to the root.
- **hrns calling plgg.** Register the stdio command or HTTP URL in the workspace `.mcp.json` under `mcpServers`. Start hrns with `--access full --extensions +mcp_servers`. For example, the [plgg-flow](/packages/plgg-flow/) binary publishes `draw_flow` and its `ui://` view over stdio.

The package README has the full interop commands and HTTP authentication options. [plgg-mcp README](https://github.com/qmu/plgg/tree/main/packages/plgg-mcp#interop-recipes)
