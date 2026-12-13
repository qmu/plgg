# plgg-mcp

> **UNSTABLE** — Experimental. Part of the [plgg monorepo](../../README.md).

Build MCP clients and servers over Fetch, stdio, or in-process transport. Register your own tools, resources, and prompts. The only runtime dependency is `plgg`.

| Import          | Use                                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------------- |
| `plgg-mcp`      | Portable wire codecs, server definitions, client operations, and `connectInProcess`                        |
| `plgg-mcp/web`  | `toMcpFetch`, `connectHttp`, HTTP and SSE codecs, protected-resource metadata, and WebCrypto state sealing |
| `plgg-mcp/node` | `serveStdio`, `connectStdio`, and in-memory legacy sessions on Node 24                                     |

In 0.2.0, import `runStdioServer` from `plgg-mcp/node`. The compatibility APIs `dispatchMcp`, `handleFrame`, `dispatchHttp`, `Tool`, `Resource`, `textResult`, and `errorResult` remain in `plgg-mcp`.

## Coverage

- **Must.** Strict JSON-RPC and request IDs, deterministic tool lists, and modern `server/discover`, per-request `_meta`, `resultType`, and cache hints (`0` ms, `private` by default). Both legacy revisions (`2025-11-25`, `2025-06-18`) use `initialize`, `notifications/initialized`, and `ping`. Streamable HTTP handles Origin and header validation, POST notifications with HTTP 202, JSON, and request-scoped SSE. Stdio uses bounded JSON lines. Tools carry core content blocks, structured content, annotations, `_meta`, and `isError`. Resources support text, blobs and template listing. The client supports auto and pinned versions, era hints, bounded pagination, schema-derived parameter headers and explicit hints, cancellation, bounded multi-round-trip requests (MRTR) with caller-supplied handlers, and authentication hooks. For legacy reverse requests it answers `ping` and uses configured handlers for elicitation, roots and sampling. [MCP 2026-07-28 versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning) · [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) · [Legacy June lifecycle](https://modelcontextprotocol.io/specification/2025-06-18/basic/lifecycle)
- **Optional.** Opt in to prompts, `{var}` resource templates, MCP Apps publishing helpers, progress and request-scoped logging, `subscriptions/listen`, W3C trace metadata, server MRTR with single-use AES-GCM state, RFC 9728 protected-resource metadata, or legacy session IDs. The `parseWwwAuthenticate` helper decodes auth challenges. Legacy HTTP omits session IDs by default. A client echoes one if the server issues it and reports `SessionExpired` on an expired session.
- **Deferred.** Tasks, `completion/complete`, split HTTP+SSE from `2024-11-05`, server-initiated legacy roots/sampling/logging, `logging/setLevel`, URL-mode elicitation, MCP Apps hosting, turnkey OAuth, full JSON Schema 2020-12 validation, SSE resumability, and durable multi-instance stores. The client reports `LegacyHttpSseUnsupported` for the old split transport.

## Serve a tool

Save this definition in `labels.ts` and compile the examples as ES modules.

```ts
import {
  asObj,
  asSoftStr,
  cast,
  forProp,
  mapResult,
  ok,
  pipe,
} from "plgg";
import {
  defineServer,
  defineTool,
  type RegisteredTool,
  withTool,
} from "plgg-mcp";

export const createReadServer = () =>
  pipe(
    defineTool({
      descriptor: {
        name: "read_label",
        inputSchema: {
          type: "object",
          properties: { key: { type: "string" } },
          required: ["key"],
        },
        annotations: { readOnlyHint: true },
      },
      decode: (raw) =>
        cast(
          raw,
          asObj,
          forProp("key", asSoftStr),
        ),
      run: async ({ key }) =>
        ok({
          content: [{ type: "text", text: key }],
          structuredContent: { key },
        }),
    }),
    mapResult((tool: RegisteredTool) =>
      pipe(
        defineServer({
          name: "labels",
          version: "1",
        }),
        withTool(tool),
      ),
    ),
  );
```

Mount the handler at your host's `/mcp` route. Pass `allowedOrigins` for permitted browser origins and `authenticate` to verify incoming credentials before dispatch. You can check access to individual tools and resources with `withAuthorization`. The `decode` callback validates arguments using plgg casters.

```ts
import { mapResult, pipe } from "plgg";
import { type McpServer } from "plgg-mcp";
import { toMcpFetch } from "plgg-mcp/web";
import { createReadServer } from "./labels.js";

export const createFetchHandler = () =>
  pipe(
    createReadServer(),
    mapResult((server: McpServer) =>
      toMcpFetch(server),
    ),
  );
```

To serve the same definition over stdio, make the following module the child process entry point. Keep application logs on stderr.

```ts
import { isErr } from "plgg";
import { serveStdio } from "plgg-mcp/node";
import { createReadServer } from "./labels.js";

const server = createReadServer();
if (isErr(server)) {
  console.error(server.content);
  process.exitCode = 1;
} else {
  await serveStdio(server.content);
}
```

## Call a tool

`auto` tries modern discovery and falls back to a legacy handshake when the peer requires it. Pin an exact revision with `eraMode` when you know the peer's contract. `listTools` follows cursors within configured limits and remembers descriptor metadata for `Mcp-Param-*` mirrors. When calling a known tool before listing, pass explicit `headerParams` if the schema declares mirrors. Use `connectStdio(command, { args })` for a child process or `connectInProcess(server)` for a local definition. The client operations are the same across transports.

```ts
import { isErr } from "plgg";
import {
  callTool,
  close,
  listTools,
} from "plgg-mcp";
import { connectHttp } from "plgg-mcp/web";

const connected = await connectHttp(
  "https://labels.example/mcp",
  { eraMode: "auto" },
);
if (isErr(connected)) {
  console.error(connected.content);
} else {
  const client = connected.content;
  try {
    const tools = await listTools()(client);
    if (isErr(tools)) {
      console.error(tools.content);
    } else if (
      tools.content.some(
        ({ name }) => name === "read_label",
      )
    ) {
      const called = await callTool(
        "read_label",
        { key: "sample" },
      )(client);
      if (isErr(called))
        console.error(called.content);
      else if (called.content.isError)
        console.error(called.content.content);
      else console.log(called.content.content);
    }
  } finally {
    await close(client);
  }
}
```

An `Err` carries a typed client failure, including remote JSON-RPC errors. An `Ok` tool reply carries an `isError` flag and optional `structuredContent`. Supply an `AbortSignal` in a call's options to cancel it.

## Interop recipes

### corpd

- **corpd client → plgg server.** Register a fixed HTTPS connection in corpd and point it at a `toMcpFetch` handler. Expect `MCP-Protocol-Version: 2025-06-18` on `initialize` and the subsequent requests. Keep `tools/list` to one page of at most 256 tools. Set `annotations.readOnlyHint` on read-only tools, return object-valued `structuredContent`, and keep the approved result pins stable (for example `/structuredContent/key`). Ordinary responses can use JSON. Any SSE response needs to finish after the correlated reply so corpd can read it to EOF.
- **plgg client → corpd server.** Use the deployment's `/mcp` URL with `connectHttp(url, { eraMode: "2025-06-18", auth })`. Supply the authorized credentials through `staticHeadersAuth` or a host-provided `AuthProvider`. Use `listTools()` to see the names granted to the current caller. Tool calls require a verified corpd actor.

### hrns

- **plgg client → hrns server.** On Node 24, use `connectStdio(binary, { args: ["mcp", "--root", root, "--read-only"], eraMode: "auto" })` with the native hrns binary. `auto` falls back to November on the legacy-only stdio peer. List the tools and use `callTool("read", { path: "notes.txt" })` with a root-relative path. For hrns's loopback HTTP server, acquire a bearer token through the hrns OAuth flow and supply it through an `AuthProvider` to `connectHttp`. The HTTP client retains the returned legacy session ID.
- **hrns client → plgg server.** Add your `serveStdio` entry point to the workspace `.mcp.json`, for example `{"mcpServers":{"labels":{"command":"node","args":["/absolute/path/to/labels-stdio.mjs"]}}}`. Start hrns with `--access full --extensions +mcp_servers`. To use HTTP, set `"type": "http"` and `"url"` in that entry and provide credential headers if required. hrns starts with `2025-11-25` and sends the HTTP version header after `initialize`. With Apps publishing metadata, a tool can link a `ui://` resource that hrns reads after a call. The [plgg-flow MCP binary](../plgg-flow/bin/plgg-flow-mcp.mjs) publishes `draw_flow` with that pattern.

## Run the interop suite

From the monorepo root with Node 24 and workspace dependencies already built:

```sh
(cd packages/plgg-mcp && npm run build)
(cd packages/plgg-flow && npm run build)
(cd packages/plgg-mcp && npm run test:interop)
```

The runner imports the built package exports. It covers native hrns stdio and its confined reads, a Go 1.27+ standard-library fixture for the corpd wire sequence over loopback JSON and finite SSE, the built plgg-flow binary and view, and a modern plgg-to-plgg HTTP exchange without `initialize`. It prints `SKIP` with a reason when hrns, Go, or the built Flow peer is absent. `HRNS_BIN` defaults to `~/.local/bin/hrns`.
