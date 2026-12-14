import {
  test,
  check,
  toBe,
  toEqual,
} from "plgg-test";
import {
  edgeMcp,
  type PublicRow,
} from "plgg-cms/edge";

const rows: ReadonlyArray<PublicRow> = [
  {
    collection: "docs",
    path: "/guide",
    lang: "en",
    url: "https://example.test/guide",
    title: "Guide",
    description: "",
    headings: ["Guide"],
    body: "How to read a Result",
  },
  {
    collection: "docs",
    path: "/result",
    lang: "en",
    url: "https://example.test/result",
    title: "Result",
    description: "",
    headings: ["Result"],
    body: "Success or failure",
  },
];
const mcp = edgeMcp({
  rows,
  origins: ["https://example.test"],
  name: "example",
});
const call = async (
  frame: unknown,
  headers: Record<string, string> = {},
) => {
  const res = await mcp(
    new Request("https://example.test/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "mcp-protocol-version": "2025-11-25",
        ...headers,
      },
      body: JSON.stringify(frame),
    }),
  );
  return {
    status: res.status,
    text: await res.text(),
  };
};

test("the edge MCP lists its three read-only tools", async () => {
  const res = await call({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/list",
  });
  return check(
    [
      res.status,
      JSON.parse(res.text).result.tools.length,
    ],
    toEqual([200, 3]),
  );
});

test("search ranks a title hit before a body hit", async () => {
  const res = await call({
    jsonrpc: "2.0",
    id: 2,
    method: "tools/call",
    params: {
      name: "search_content",
      arguments: { query: "result" },
    },
  });
  const found = JSON.parse(res.text).result
    .structuredContent.results;
  return check(
    [found.length, found[0].path],
    toEqual([2, "/result"]),
  );
});

test("get_article returns the bundled row", async () => {
  const res = await call({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "get_article",
      arguments: {
        collection: "docs",
        path: "/guide",
      },
    },
  });
  return check(
    JSON.parse(res.text).result.structuredContent
      .body,
    toBe("How to read a Result"),
  );
});

test("a foreign origin is refused", async () => {
  const res = await call(
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/list",
    },
    { origin: "https://elsewhere.test" },
  );
  return check(res.status, toBe(403));
});

const serverInfoOf = async (
  handler: ReturnType<typeof edgeMcp>,
) => {
  const res = await handler(
    new Request("https://example.test/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "mcp-protocol-version": "2025-06-18",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: {
            name: "spec",
            version: "1",
          },
        },
      }),
    }),
  );
  return JSON.parse(await res.text()).result
    .serverInfo;
};

test("initialize introduces the edge MCP by its display title when given", async () =>
  check(
    await serverInfoOf(
      edgeMcp({
        rows,
        origins: ["https://example.test"],
        name: "example",
        title: "example Docs MCP",
      }),
    ),
    toEqual({
      name: "example",
      version: "1",
      title: "example Docs MCP",
    }),
  ));

test("initialize carries no title when none is given", async () =>
  check(
    await serverInfoOf(mcp),
    toEqual({ name: "example", version: "1" }),
  ));

test("initialize omits a blank title", async () =>
  check(
    await serverInfoOf(
      edgeMcp({
        rows,
        origins: ["https://example.test"],
        name: "example",
        title: "   ",
      }),
    ),
    toEqual({ name: "example", version: "1" }),
  ));
