import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import {
  err,
  isErr,
  isSome,
  ok,
  pipe,
  some,
} from "plgg";
import {
  defineServer,
  defineResource,
  defineTool,
  withResource,
  withAuthorization,
  withDefaultCache,
  withExtensions,
  withInstructions,
  withTool,
} from "plgg-mcp/domain/model/Server";
import { asJsonObject } from "plgg-mcp/domain/model/Json";
import {
  CLIENT_CAPABILITIES_META,
  PROTOCOL_VERSION_META,
} from "plgg-mcp/domain/model/Meta";
import { rpcCall } from "plgg-mcp/domain/model/RpcMessage";
import { buildHeaderMirror } from "plgg-mcp/domain/usecase/headerMirror";
import { compileHeaderParameters } from "plgg-mcp/domain/usecase/headerParameters";
import { toMcpFetch } from "plgg-mcp/entrypoints/web";

const info = { name: "phase2", version: "1" };
const meta = {
  [PROTOCOL_VERSION_META]: "2026-07-28",
  [CLIENT_CAPABILITIES_META]: {},
};
const post = (
  method: string,
  params: object,
  headers: Readonly<Record<string, string>> = {},
) =>
  new Request("https://example.test/mcp", {
    method: "POST",
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "a",
      method,
      params,
    }),
    headers: {
      "Content-Type": "application/json",
      Accept:
        "application/json, text/event-stream",
      ...headers,
    },
  });

const modern = (
  method: string,
  params: object = {},
  headers: Readonly<Record<string, string>> = {},
) =>
  post(
    method,
    { ...params, _meta: meta },
    {
      "Mcp-Method": method,
      "MCP-Protocol-Version": "2026-07-28",
      ...headers,
    },
  );

test("Fetch checks origin, method and auth before consuming the body", async () => {
  const challenged = toMcpFetch(
    defineServer(info),
    {
      allowedOrigins: ["https://example.test"],
      authenticate: () =>
        err({
          status: 401,
          headers: {
            "WWW-Authenticate":
              'Bearer realm="mcp"',
          },
        }),
    },
  );
  const denied = modern(
    "tools/list",
    {},
    { Origin: "null" },
  );
  const unauthorized = modern(
    "tools/list",
    {},
    { Origin: "https://example.test" },
  );
  const invalidVerb = new Request(
    "https://example.test/mcp",
  );
  const badOrigin = await challenged(denied);
  const method = await challenged(invalidVerb);
  const auth = await challenged(unauthorized);
  return all([
    check(
      [
        badOrigin.status,
        method.status,
        auth.status,
      ],
      toEqual([403, 405, 401]),
    ),
    check(
      method.headers.get("Allow"),
      toBe("POST"),
    ),
    check(
      auth.headers.get("WWW-Authenticate"),
      toBe('Bearer realm="mcp"'),
    ),
    check(
      denied.bodyUsed || unauthorized.bodyUsed,
      toBe(false),
    ),
  ]);
});

test("modern Fetch requires metadata and mirrors, distinguishes unsupported versions, and guards request size", async () => {
  const fetch = toMcpFetch(defineServer(info), {
    maxRequestBytes: 2048,
  });
  const missing = await fetch(
    post(
      "tools/list",
      {
        _meta: {
          [PROTOCOL_VERSION_META]: "2026-07-28",
        },
      },
      {
        "MCP-Protocol-Version": "2026-07-28",
        "Mcp-Method": "tools/list",
      },
    ),
  );
  const mismatched = await fetch(
    modern(
      "tools/list",
      {},
      { "Mcp-Method": "tools/call" },
    ),
  );
  const unknown = await fetch(modern("missing"));
  const unsupported = await fetch(
    post(
      "server/discover",
      {
        _meta: {
          ...meta,
          [PROTOCOL_VERSION_META]: "2027-03-30",
        },
      },
      {
        "MCP-Protocol-Version": "2027-03-30",
        "Mcp-Method": "server/discover",
      },
    ),
  );
  const big = await fetch(
    modern("tools/list", {
      ignored: "🌐".repeat(800),
    }),
  );
  const batch = await fetch(
    new Request("https://example.test/mcp", {
      method: "POST",
      body: "[]",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    }),
  );
  const unaccepted = await fetch(
    modern(
      "tools/list",
      {},
      {
        Accept:
          "application/json;q=0, text/event-stream;q=0",
      },
    ),
  );
  return all([
    check(
      [
        missing.status,
        mismatched.status,
        unknown.status,
        unsupported.status,
        big.status,
        batch.status,
        unaccepted.status,
      ],
      toEqual([
        400, 400, 404, 400, 413, 400, 406,
      ]),
    ),
    check(
      (await missing.text()).includes("-32602"),
      toBe(true),
    ),
    check(
      (await mismatched.text()).includes(
        "-32020",
      ),
      toBe(true),
    ),
    check(
      (await unknown.text()).includes("-32601"),
      toBe(true),
    ),
    check(
      (await unsupported.text()).includes(
        '"supported":["2026-07-28","2025-11-25","2025-06-18"]',
      ),
      toBe(true),
    ),
    check(
      (await batch.text()).includes('"id"'),
      toBe(false),
    ),
  ]);
});

test("Fetch uses tool schema mirrors before execution and returns cached resource metadata", async () => {
  const inputSchema = {
    type: "object",
    properties: {
      tag: {
        type: "string",
        "x-mcp-header": "Tag",
      },
    },
  };
  let calls = 0;
  const tool = defineTool({
    descriptor: { name: "検索", inputSchema },
    decode: asJsonObject,
    run: async () => {
      calls += 1;
      return ok({
        content: [
          {
            type: "image",
            mimeType: "image/png",
            data: "AA==",
          },
        ],
        structuredContent: 42,
        _meta: { "example.com/key": "value" },
      });
    },
  });
  const mirrorPlan =
    compileHeaderParameters(inputSchema);
  if (isErr(tool) || isErr(mirrorPlan))
    return check(false, toBe(true));

  const args = {
    name: "検索",
    arguments: { tag: " 確認 " },
    _meta: meta,
  };
  const mirrors = buildHeaderMirror(
    rpcCall("a", "tools/call", some(args)),
    {
      era: "modern",
      parameters: mirrorPlan.content,
    },
  );
  if (isErr(mirrors))
    return check(false, toBe(true));

  const uri = "file:///fixture";
  const resource = defineResource(
    { uri, name: "fixture" },
    async () => ok({ uri, blob: "AA==" }),
  );
  const fetch = toMcpFetch(
    withResource(resource)(
      withTool(tool.content)(defineServer(info)),
    ),
  );
  const bad = await fetch(
    post("tools/call", args, {
      ...mirrors.content,
      "Mcp-Param-Tag": "wrong",
    }),
  );
  const call = await fetch(
    post("tools/call", args, mirrors.content),
  );
  const resourceReply = await fetch(
    modern(
      "resources/read",
      { uri },
      { "Mcp-Name": uri },
    ),
  );
  const missing = await fetch(
    modern(
      "resources/read",
      { uri: "missing" },
      { "Mcp-Name": "missing" },
    ),
  );
  const legacy = await fetch(
    post(
      "tools/call",
      {
        name: args.name,
        arguments: args.arguments,
      },
      { "MCP-Protocol-Version": "2025-11-25" },
    ),
  );
  const text = await call.text();
  const data = await resourceReply.text();
  const legacyText = await legacy.text();
  return all([
    check(bad.status, toBe(400)),
    check(
      (await bad.text()).includes("-32020"),
      toBe(true),
    ),
    check(calls, toBe(2)),
    check(
      text.includes('"structuredContent":42') &&
        text.includes('"type":"image"') &&
        text.includes(
          '"example.com/key":"value"',
        ),
      toBe(true),
    ),
    check(
      data.includes('"cacheScope":"private"') &&
        data.includes('"ttlMs":0') &&
        data.includes('"blob":"AA=="'),
      toBe(true),
    ),
    check(
      (await missing.text()).includes("-32602"),
      toBe(true),
    ),
    check(
      legacyText.includes('"text":"42"') &&
        !legacyText.includes(
          '"structuredContent"',
        ) &&
        !legacyText.includes('"resultType"'),
      toBe(true),
    ),
  ]);
});

test("canceling a modern Fetch SSE body signals the running handler", async () => {
  let canceled = false;
  const tool = defineTool({
    descriptor: {
      name: "wait",
      inputSchema: { type: "object" },
    },
    decode: asJsonObject,
    run: (_args, context) =>
      new Promise((resolve) => {
        const complete = () => {
          canceled = true;
          resolve(ok({ content: [] }));
        };
        if (context.signal.aborted) complete();
        else
          context.signal.addEventListener(
            "abort",
            complete,
            { once: true },
          );
      }),
  });
  if (isErr(tool))
    return check(isErr(tool), toBe(false));
  const fetch = toMcpFetch(
    withTool(tool.content)(defineServer(info)),
    { preferSse: true },
  );
  const response = await fetch(
    modern(
      "tools/call",
      { name: "wait" },
      { "Mcp-Name": "wait" },
    ),
  );
  await response.body?.cancel();
  return all([
    check(
      response.headers.get("Content-Type"),
      toBe("text/event-stream"),
    ),
    check(canceled, toBe(true)),
  ]);
});

test("Fetch negotiates supported Accept types with explicit exclusions", async () => {
  const fetch = toMcpFetch(defineServer(info), {
    preferSse: true,
  });
  const request = (accept: string) =>
    fetch(
      modern(
        "tools/list",
        {},
        { Accept: accept },
      ),
    );
  const onlyJson = await request(
    "application/json",
  );
  const onlySse = await request(
    "text/event-stream",
  );
  const excludedSse = await request(
    "*/*, text/event-stream;q=0",
  );
  const unsupported = await request("text/plain");
  await Promise.all([
    onlyJson.text(),
    onlySse.text(),
    excludedSse.text(),
  ]);
  return all([
    check(
      onlyJson.headers.get("Content-Type"),
      toBe("application/json"),
    ),
    check(
      onlySse.headers.get("Content-Type"),
      toBe("text/event-stream"),
    ),
    check(
      excludedSse.headers.get("Content-Type"),
      toBe("application/json"),
    ),
    check(unsupported.status, toBe(406)),
  ]);
});

test("modern discovery and tool listing use configured metadata, stable order, and per-request grants", async () => {
  const register = (name: string) =>
    defineTool({
      descriptor: {
        name,
        inputSchema: { type: "object" },
      },
      decode: asJsonObject,
      run: async () =>
        ok({
          content: [{ type: "text", text: name }],
        }),
    });
  const first = register("zeta");
  const second = register("alpha");
  if (isErr(first) || isErr(second))
    return check(false, toBe(true));
  const server = pipe(
    defineServer(info),
    withTool(first.content),
    withTool(second.content),
    withDefaultCache({
      ttlMs: 250,
      cacheScope: "private",
    }),
    withInstructions("Fixture instructions"),
    withExtensions({ "example.com/feature": {} }),
    withAuthorization(
      (context, target) =>
        target.kind !== "tool" ||
        target.name !== "zeta" ||
        (isSome(context.principal) &&
          context.principal.content === "staff"),
    ),
  );
  const fetch = toMcpFetch(server, {
    authenticate: (request) =>
      ok(
        some(
          request.headers.get("Authorization") ??
            "",
        ),
      ),
  });
  const discovered = await fetch(
    modern("server/discover"),
  );
  const staff = await fetch(
    modern(
      "tools/list",
      {},
      { Authorization: "staff" },
    ),
  );
  const guest = await fetch(modern("tools/list"));
  const denied = await fetch(
    modern(
      "tools/call",
      { name: "zeta" },
      { "Mcp-Name": "zeta" },
    ),
  );
  const order = await staff.text();
  const discovery = await discovered.text();
  return all([
    check(discovered.status, toBe(200)),
    check(
      discovery.includes(
        '"instructions":"Fixture instructions"',
      ) &&
        discovery.includes(
          '"example.com/feature":{}',
        ) &&
        discovery.includes('"ttlMs":250'),
      toBe(true),
    ),
    check(
      order.includes('"name":"alpha"') &&
        order.indexOf('"name":"alpha"') <
          order.indexOf('"name":"zeta"'),
      toBe(true),
    ),
    check(
      (await guest.text()).includes(
        '"name":"zeta"',
      ),
      toBe(false),
    ),
    check(denied.status, toBe(400)),
    check(
      (await denied.text()).includes("-32602"),
      toBe(true),
    ),
  ]);
});
