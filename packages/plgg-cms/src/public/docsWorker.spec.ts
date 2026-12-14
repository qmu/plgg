import {
  test,
  check,
  all,
  toBe,
  toEqual,
} from "plgg-test";
import {
  docsWorker,
  publicRowsOf,
} from "plgg-cms/edge";

const row = {
  collection: "docs",
  path: "/guide",
  lang: "en",
  url: "https://example.test/guide",
  title: "Guide",
  description: "",
  headings: ["Guide"],
  body: "Columns open to the right.",
};

test("publicRowsOf keeps rows and drops anything else", () =>
  check(
    publicRowsOf([row, { path: 1 }, null]).length,
    toBe(1),
  ));

test("publicRowsOf reads a non-array as no rows", () =>
  check(publicRowsOf({}).length, toBe(0)));

const worker = docsWorker({
  name: "example",
  origin: "https://example.test",
  rows: [row],
});

const assets = {
  fetch: (): Promise<Response> =>
    Promise.resolve(new Response("page")),
};

test("docsWorker answers /mcp itself", async () =>
  check(
    (
      await worker.fetch(
        new Request("https://example.test/mcp", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "mcp-protocol-version": "2025-11-25",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/list",
          }),
        }),
        { ASSETS: assets },
      )
    ).status,
    toBe(200),
  ));

test("docsWorker hands every other path to the assets", async () =>
  check(
    await (
      await worker.fetch(
        new Request("https://example.test/guide"),
        { ASSETS: assets },
      )
    ).text(),
    toBe("page"),
  ));

const initializeServerInfo = async (
  title: string | undefined,
): Promise<unknown> => {
  const target = docsWorker({
    name: "example",
    ...(title === undefined ? {} : { title }),
    origin: "https://example.test",
    rows: [row],
  });
  const res = await target.fetch(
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
    { ASSETS: assets },
  );
  return JSON.parse(await res.text()).result
    .serverInfo;
};

test("docsWorker passes its title to the MCP serverInfo", async () =>
  check(
    await initializeServerInfo(
      "example Docs MCP",
    ),
    toEqual({
      name: "example",
      version: "1",
      title: "example Docs MCP",
    }),
  ));

test("docsWorker sends no title when none or a blank one is given", async () =>
  all([
    check(
      await initializeServerInfo(undefined),
      toEqual({ name: "example", version: "1" }),
    ),
    check(
      await initializeServerInfo(""),
      toEqual({ name: "example", version: "1" }),
    ),
  ]));
