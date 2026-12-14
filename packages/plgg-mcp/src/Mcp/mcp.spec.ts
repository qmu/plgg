import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import {
  type Option,
  ok,
  err,
  some,
  defect,
  isErr,
} from "plgg";
import {
  type RpcRequest,
  type RpcResponse,
  type RpcId,
} from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type Tool,
  type ServerInfo,
  textResult,
  errorResult,
} from "plgg-mcp/Mcp/model/Tool";
import { asJsonObject } from "plgg-mcp/domain/model/Json";
import { dispatchMcp } from "plgg-mcp/Mcp/usecase/dispatchMcp";

const echoTool: Tool = {
  name: "echo",
  description: "echoes its args",
  inputSchema: { type: "object" },
  call: async (args) =>
    ok(textResult(JSON.stringify(args))),
};
const failTool: Tool = {
  name: "boom",
  description: "always defects",
  inputSchema: {},
  call: async () => err(defect("kaboom")),
};
const domainErrTool: Tool = {
  name: "nope",
  description: "reports a domain error",
  inputSchema: {},
  call: async () =>
    ok(errorResult("not allowed")),
};

const server: ServerInfo = {
  name: "plgg-mcp",
  version: "0.0.1",
};
const dispatch = dispatchMcp(
  [echoTool, failTool, domainErrTool],
  server,
);

const req = (
  method: string,
  params: unknown,
  id: Option<RpcId> = some(1),
): RpcRequest => ({ id, method, params });

const tag = (r: RpcResponse): string => r.__tag;
const value = (r: RpcResponse): unknown =>
  r.__tag === "RpcOk"
    ? r.content.value
    : r.content.error;

test("initialize returns the protocol version + server info", async () => {
  const r = await dispatch(req("initialize", {}));
  const decoded = asJsonObject(value(r));
  const info = isErr(decoded)
    ? {}
    : decoded.content;
  return all([
    check(tag(r), toBe("RpcOk")),
    check(
      info["protocolVersion"],
      toBe("2025-11-25"),
    ),
  ]);
});

test("initialize carries the server's display title only when set", async () => {
  const serverInfoOf = async (
    info: ServerInfo,
  ): Promise<unknown> => {
    const r = await dispatchMcp(
      [],
      info,
    )(req("initialize", {}));
    const decoded = asJsonObject(value(r));
    return isErr(decoded)
      ? undefined
      : decoded.content["serverInfo"];
  };
  const titled = asJsonObject(
    await serverInfoOf({
      name: "plgg",
      version: "1",
      title: "plgg Docs MCP",
    }),
  );
  const plain = asJsonObject(
    await serverInfoOf(server),
  );
  return all([
    check(
      isErr(titled)
        ? undefined
        : titled.content["title"],
      toBe("plgg Docs MCP"),
    ),
    check(
      isErr(titled)
        ? undefined
        : titled.content["name"],
      toBe("plgg"),
    ),
    check(
      isErr(plain)
        ? true
        : "title" in plain.content,
      toBe(false),
    ),
  ]);
});

test("tools/list lists every registered tool", async () => {
  const r = await dispatch(req("tools/list", {}));
  const decoded = asJsonObject(value(r));
  const listed = isErr(decoded)
    ? []
    : decoded.content.tools;
  const tools = Array.isArray(listed)
    ? listed
    : [];
  return all([
    check(tag(r), toBe("RpcOk")),
    check(tools.length, toBe(3)),
  ]);
});

test("tools/call runs a tool and returns its result", async () => {
  const r = await dispatch(
    req("tools/call", {
      name: "echo",
      arguments: { x: 1 },
    }),
  );
  return check(tag(r), toBe("RpcOk"));
});

test("a domain-error tool result still rides a success response (isError)", async () => {
  const r = await dispatch(
    req("tools/call", {
      name: "nope",
      arguments: {},
    }),
  );
  const decoded = asJsonObject(value(r));
  const isError =
    !isErr(decoded) &&
    decoded.content.isError === true;
  return all([
    check(tag(r), toBe("RpcOk")),
    check(isError, toBe(true)),
  ]);
});

test("a defecting tool, an unknown tool, bad params, and an unknown method are JSON-RPC errors", async () => {
  const boom = await dispatch(
    req("tools/call", {
      name: "boom",
      arguments: {},
    }),
  );
  const missing = await dispatch(
    req("tools/call", {
      name: "ghost",
      arguments: {},
    }),
  );
  const badParams = await dispatch(
    req("tools/call", { arguments: {} }),
  );
  const badMethod = await dispatch(
    req("resources/list", {}),
  );
  return all([
    check(tag(boom), toBe("RpcErr")),
    check(tag(missing), toBe("RpcErr")),
    check(tag(badParams), toBe("RpcErr")),
    check(tag(badMethod), toBe("RpcErr")),
  ]);
});

const viewTool: Tool = {
  name: "show",
  description: "shows a view",
  inputSchema: { type: "object" },
  meta: { ui: { resourceUri: "ui://demo/view" } },
  call: async () =>
    ok({
      ...textResult("shown"),
      structuredContent: { n: 1 },
    }),
};
const appDispatch = dispatchMcp(
  [viewTool],
  server,
  [
    {
      uri: "ui://demo/view",
      name: "view",
      mimeType: "text/html;profile=mcp-app",
      read: async () => ok("<p>view</p>"),
    },
  ],
);

test("an MCP Apps server lists its view, reads it, and says it offers resources", async () => {
  const init = JSON.stringify(
    value(
      await appDispatch(req("initialize", {})),
    ),
  );
  const listed = JSON.stringify(
    value(
      await appDispatch(req("tools/list", {})),
    ),
  );
  const called = JSON.stringify(
    value(
      await appDispatch(
        req("tools/call", {
          name: "show",
          arguments: {},
        }),
      ),
    ),
  );
  const resources = JSON.stringify(
    value(
      await appDispatch(
        req("resources/list", {}),
      ),
    ),
  );
  const read = JSON.stringify(
    value(
      await appDispatch(
        req("resources/read", {
          uri: "ui://demo/view",
        }),
      ),
    ),
  );
  const missing = await appDispatch(
    req("resources/read", {
      uri: "ui://demo/none",
    }),
  );
  const plain = JSON.stringify(
    value(await dispatch(req("initialize", {}))),
  );
  return all([
    check(
      init.includes('"resources":{}'),
      toBe(true),
    ),
    check(
      plain.includes("resources"),
      toBe(false),
    ),
    check(
      listed.includes(
        '"_meta":{"ui":{"resourceUri":"ui://demo/view"}}',
      ),
      toBe(true),
    ),
    check(
      called.includes(
        '"structuredContent":{"n":1}',
      ),
      toBe(true),
    ),
    check(
      resources.includes(
        '"mimeType":"text/html;profile=mcp-app"',
      ),
      toBe(true),
    ),
    check(
      read.includes('"text":"<p>view</p>"'),
      toBe(true),
    ),
    check(tag(missing), toBe("RpcErr")),
  ]);
});
