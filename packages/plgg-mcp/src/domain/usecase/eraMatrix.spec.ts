import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import { isErr, ok, pipe } from "plgg";
import {
  type ClientOptions,
  type JsonObject,
  type LegacyVersion,
  MODERN_VERSION,
  asJsonObject,
  callTool,
  close,
  connectInProcess,
  defineResource,
  defineServer,
  defineTool,
  listResourceTemplates,
  listResources,
  listTools,
  parseFrame,
  readResource,
  withResource,
  withTool,
} from "plgg-mcp";
import {
  connectHttp,
  toMcpFetch,
} from "plgg-mcp/entrypoints/web";

const descriptor = {
  name: "echo",
  inputSchema: { type: "object" },
};
const uri = "ui://matrix/view";
const server = () => {
  const echo = defineTool({
    descriptor,
    decode: asJsonObject,
    run: async (args, ctx) =>
      ok({
        content: [
          { type: "text", text: ctx.version },
        ],
        structuredContent: args,
      }),
  });
  const base = pipe(
    defineServer({
      name: "matrix",
      version: "1",
    }),
    withResource(
      defineResource(
        { uri, name: "view" },
        async () => ok({ uri, text: "view" }),
      ),
    ),
  );
  return isErr(echo)
    ? base
    : withTool(echo.content)(base);
};

const requestFrame = async (request: Request) =>
  parseFrame(await request.text());
const route = toMcpFetch(server(), {
  preferSse: true,
});

const dual =
  (
    mode: NonNullable<ClientOptions["eraMode"]>,
    expected: string,
  ) =>
  async () => {
    const seen: Array<
      readonly [string, string | null]
    > = [];
    const result = await connectHttp(
      "https://dual.test/mcp",
      {
        eraMode: mode,
        sendInitializeVersion: true,
        fetch: async (request) => {
          const frame = await requestFrame(
            request.clone(),
          );
          if (
            !isErr(frame) &&
            (frame.content.__tag === "RpcCall" ||
              frame.content.__tag ===
                "RpcNotification")
          )
            seen.push([
              frame.content.content.method,
              request.headers.get(
                "mcp-protocol-version",
              ),
            ]);
          return route(request);
        },
      },
    );
    if (isErr(result))
      return check(
        result.content,
        toBe("connected"),
      );
    const client = result.content;
    try {
      const tools = await listTools()(client);
      const call = await callTool("echo", {
        key: "value",
      })(client);
      const resources =
        await listResources()(client);
      const read =
        await readResource(uri)(client);
      const templates =
        await listResourceTemplates()(client);
      const lifecycle =
        expected === MODERN_VERSION
          ? ["server/discover"]
          : [
              "initialize",
              "notifications/initialized",
            ];
      return all([
        check(
          client.peer.version,
          toBe(expected),
        ),
        check(
          seen,
          toEqual(
            [
              ...lifecycle,
              "tools/list",
              "tools/call",
              "resources/list",
              "resources/read",
              "resources/templates/list",
            ].map((method) => [method, expected]),
          ),
        ),
        check(
          isErr(tools)
            ? tools.content
            : tools.content.map(
                ({ name }) => name,
              ),
          toEqual(["echo"]),
        ),
        check(
          isErr(call)
            ? call.content
            : call.content.structuredContent
                .content,
          toEqual({ key: "value" }),
        ),
        check(
          isErr(resources)
            ? resources.content
            : resources.content.map(
                (item) => item.uri,
              ),
          toEqual([uri]),
        ),
        check(
          isErr(read)
            ? read.content
            : read.content,
          toEqual([{ uri, text: "view" }]),
        ),
        check(
          isErr(templates)
            ? templates.content
            : templates.content,
          toEqual([]),
        ),
      ]);
    } finally {
      await close(client);
    }
  };

test(
  "auto discovers a dual-era server and uses modern SSE",
  dual("auto", MODERN_VERSION),
);
test(
  "modern pin uses modern discovery",
  dual(MODERN_VERSION, MODERN_VERSION),
);
test(
  "June pin handshakes at exactly June",
  dual("2025-06-18", "2025-06-18"),
);
test(
  "November pin handshakes at exactly November",
  dual("2025-11-25", "2025-11-25"),
);

type ProbeReply = (
  id: string | number,
) => Response;

const rpcError = (
  id: string | number,
  code: number,
  status: number,
  data?: JsonObject,
) =>
  Response.json(
    {
      jsonrpc: "2.0",
      id,
      error: {
        code,
        message: "probe rejected",
        ...(data === undefined ? {} : { data }),
      },
    },
    { status },
  );

const legacyPeer = (
  version: LegacyVersion,
  probe: ProbeReply,
) => {
  const seen: JsonObject[] = [];
  const fetch = async (request: Request) => {
    const wire = await requestFrame(request);
    if (isErr(wire))
      return new Response(null, { status: 400 });
    const frame = wire.content;
    if (frame.__tag === "RpcNotification") {
      seen.push({ method: frame.content.method });
      return new Response(null, { status: 202 });
    }
    if (frame.__tag !== "RpcCall")
      return new Response(null, { status: 400 });
    const { id, method, params } = frame.content;
    seen.push({
      id,
      method,
      params:
        params.__tag === "Some"
          ? params.content
          : {},
    });
    if (method === "server/discover")
      return probe(id);
    const result =
      method === "initialize"
        ? {
            protocolVersion: version,
            capabilities: { tools: {} },
            serverInfo: {
              name: "legacy",
              version: "1",
            },
          }
        : method === "tools/list"
          ? { tools: [descriptor] }
          : {
              content: [
                { type: "text", text: "legacy" },
              ],
            };
    return Response.json({
      jsonrpc: "2.0",
      id,
      result,
    });
  };
  return { fetch, seen };
};

const fallBack =
  (
    version: LegacyVersion,
    probe: ProbeReply,
    offered: LegacyVersion = "2025-11-25",
  ) =>
  async () => {
    const { fetch, seen } = legacyPeer(
      version,
      probe,
    );
    const first = await connectHttp(
      "https://legacy.test/mcp",
      { fetch },
    );
    if (isErr(first))
      return check(
        first.content,
        toBe("connected"),
      );
    const listed = await listTools()(
      first.content,
    );
    await close(first.content);
    const second = await connectHttp(
      "https://legacy.test/mcp",
      { fetch },
    );
    if (isErr(second))
      return check(
        second.content,
        toBe("reconnected"),
      );
    await close(second.content);
    return all([
      check(
        first.content.peer.version,
        toBe(version),
      ),
      check(
        isErr(listed)
          ? listed.content
          : listed.content,
        toEqual([descriptor]),
      ),
      check(
        seen.map((item) => [
          item.method,
          item.id,
        ]),
        toEqual([
          ["server/discover", 1],
          ["initialize", 2],
          [
            "notifications/initialized",
            undefined,
          ],
          ["tools/list", 3],
          ["initialize", 1],
          [
            "notifications/initialized",
            undefined,
          ],
        ]),
      ),
      check(
        seen[1]?.params,
        toEqual({
          protocolVersion: offered,
          capabilities: {},
          clientInfo: {
            name: "plgg-mcp",
            version: "0.2.0",
          },
        }),
      ),
    ]);
  };

test(
  "auto negotiates with June-only corpd-style HTTP 200 error",
  fallBack("2025-06-18", (id) =>
    rpcError(id, -32601, 200),
  ),
);
test(
  "auto negotiates with November-only peer on -32002",
  fallBack("2025-11-25", (id) =>
    rpcError(id, -32002, 200),
  ),
);
test(
  "auto negotiates with a legacy peer on -32600",
  fallBack("2025-11-25", (id) =>
    rpcError(id, -32600, 200),
  ),
);
test(
  "auto falls back on unrecognized HTTP 400",
  fallBack(
    "2025-11-25",
    () =>
      new Response("bad request", {
        status: 400,
      }),
  ),
);
test(
  "auto falls back on hrns missing-session response",
  fallBack("2025-11-25", (id) =>
    rpcError(id, -32001, 404),
  ),
);
test(
  "auto picks explicitly supported June after -32022",
  fallBack(
    "2025-06-18",
    (id) =>
      rpcError(id, -32022, 400, {
        requested: MODERN_VERSION,
        supported: ["2025-06-18"],
      }),
    "2025-06-18",
  ),
);

test("modern version errors with no common revision stay typed", async () => {
  const peer = legacyPeer("2025-11-25", (id) =>
    rpcError(id, -32022, 400, {
      requested: MODERN_VERSION,
      supported: ["2027-03-30"],
    }),
  );
  const result = await connectHttp(
    "https://legacy.test/mcp",
    { fetch: peer.fetch },
  );
  return all([
    check(
      isErr(result) && result.content.__tag,
      toBe("UnsupportedProtocolVersion"),
    ),
    check(peer.seen.length, toBe(1)),
  ]);
});

test("a legacy pin rejects a counteroffer without acknowledging it", async () => {
  const peer = legacyPeer("2025-11-25", (id) =>
    rpcError(id, -32601, 200),
  );
  const result = await connectHttp(
    "https://legacy.test/mcp",
    { fetch: peer.fetch, eraMode: "2025-06-18" },
  );
  return all([
    check(
      isErr(result) && result.content.__tag,
      toBe("UnsupportedProtocolVersion"),
    ),
    check(peer.seen.length, toBe(1)),
  ]);
});

test("auto reports a split HTTP+SSE endpoint without opening its GET stream", async () => {
  const methods: string[] = [];
  const result = await connectHttp(
    "https://split.test/sse",
    {
      fetch: async (request) => {
        methods.push(request.method);
        return new Response(null, {
          status: 405,
          headers: { allow: "GET" },
        });
      },
    },
  );
  return all([
    check(
      isErr(result) && result.content.__tag,
      toBe("LegacyHttpSseUnsupported"),
    ),
    check(methods, toEqual(["POST", "POST"])),
  ]);
});

test("portable in-process client uses the same operations without Fetch", async () => {
  const result = await connectInProcess(server());
  if (isErr(result))
    return check(
      result.content,
      toBe("connected"),
    );
  const read = await readResource(uri)(
    result.content,
  );
  await close(result.content);
  const after = await listTools()(result.content);
  return all([
    check(
      isErr(read) ? read.content : read.content,
      toEqual([{ uri, text: "view" }]),
    ),
    check(
      isErr(after) && after.content.__tag,
      toBe("ClientClosed"),
    ),
  ]);
});
