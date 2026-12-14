import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import {
  access,
  mkdir,
  mkdtemp,
  rm,
  readFile,
  writeFile,
} from "node:fs/promises";
import { createServer } from "node:http";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  asObj,
  asSoftStr,
  cast,
  forProp,
  getOr,
  matchResult,
  ok,
  pipe,
  some,
  err,
} from "plgg";
import {
  asJsonObject,
  callTool,
  close,
  defineServer,
  defineTool,
  listTools,
  readResource,
  withTool,
} from "plgg-mcp";
import { connectStdio } from "plgg-mcp/node";
import {
  connectHttp,
  toMcpFetch,
} from "plgg-mcp/web";

// mkdtempDisposable is missing from older Node 24 releases.
const tempFixture = async (prefix) => {
  const path = await mkdtemp(prefix);
  return {
    path,
    [Symbol.asyncDispose]: () =>
      rm(path, { recursive: true, force: true }),
  };
};

const run = promisify(execFile);
const value = (result, operation) =>
  matchResult(
    (error) =>
      assert.fail(
        `${operation}: ${JSON.stringify(error)}`,
      ),
    (content) => content,
  )(result);

const exists = (path) =>
  access(path).then(
    () => true,
    (error) => {
      if (error.code === "ENOENT") return false;
      throw error;
    },
  );

const hrns = resolve(
  process.env.HRNS_BIN ??
    join(homedir(), ".local", "bin", "hrns"),
);

test("hrns stdio falls back, reads within its root, refuses traversal and stops", async (t) => {
  if (!(await exists(hrns)))
    return t.skip(
      `hrns binary missing at ${hrns}`,
    );
  await using fixture = await tempFixture(
    join(tmpdir(), "plgg-interop-hrns-"),
  );
  const root = join(fixture.path, "root");
  const audit = join(fixture.path, "audit.jsonl");
  const marker = "plgg-interop-inside";
  const outside = "plgg-interop-outside";
  await mkdir(root);
  await writeFile(
    join(root, "marker.txt"),
    marker,
  );
  await writeFile(
    join(fixture.path, "outside.txt"),
    outside,
  );

  const client = value(
    await connectStdio(hrns, {
      args: [
        "mcp",
        "--root",
        root,
        "--read-only",
        "--audit-log",
        audit,
      ],
      env: { HOME: fixture.path },
      eraMode: "auto",
      timeoutMs: 10_000,
    }),
    "connect hrns",
  );
  try {
    assert.equal(
      client.peer.version,
      "2025-11-25",
    );
    const tools = value(
      await listTools()(client),
      "list hrns tools",
    );
    assert.ok(
      tools.some(({ name }) => name === "read"),
    );
    assert.ok(
      !tools.some(({ name }) => name === "write"),
    );
    const read = value(
      await callTool("read", {
        path: "marker.txt",
      })(client),
      "read marker",
    );
    assert.equal(read.isError, false);
    assert.ok(
      read.content.some(
        (block) =>
          block.type === "text" &&
          block.text.includes(marker),
      ),
    );
    const refused = value(
      await callTool("read", {
        path: "../outside.txt",
      })(client),
      "read outside root",
    );
    assert.equal(refused.isError, true);
    assert.ok(
      !JSON.stringify(refused).includes(outside),
    );
  } finally {
    await close(client);
  }

  const events = (await readFile(audit, "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  // The pre-initialize server/discover audit entry has method "other".
  assert.deepEqual(
    events
      .filter(({ event }) => event === "request")
      .map(({ method }) => method),
    [
      "other",
      "initialize",
      "notifications/initialized",
      "tools/list",
      "tools/call",
      "tools/call",
    ],
  );
  assert.deepEqual(events.at(-1), {
    event: "stopped",
  });
});

const flowBin = fileURLToPath(
  new URL(
    "../../../plgg-flow/bin/plgg-flow-mcp.mjs",
    import.meta.url,
  ),
);
const flowDist = fileURLToPath(
  new URL(
    "../../../plgg-flow/dist/mcp.es.js",
    import.meta.url,
  ),
);

test("built plgg-flow stdio publishes draw_flow and its Apps view", async (t) => {
  if (
    !(await exists(flowBin)) ||
    !(await exists(flowDist))
  )
    return t.skip(
      "plgg-flow bin or dist missing; build packages/plgg-flow first",
    );
  const client = value(
    await connectStdio(process.execPath, {
      args: [flowBin],
      timeoutMs: 10_000,
    }),
    "connect Flow",
  );
  try {
    const tools = value(
      await listTools()(client),
      "list Flow tools",
    );
    const draw = tools.find(
      ({ name }) => name === "draw_flow",
    );
    assert.equal(
      draw?._meta?.ui?.resourceUri,
      "ui://plgg-flow/diagram",
    );
    const result = value(
      await callTool("draw_flow", {
        spec: "A -> B\nB -> C",
      })(client),
      "draw a flow",
    );
    assert.equal(result.isError, false);
    const diagram = value(
      asJsonObject(
        pipe(result.structuredContent, getOr({})),
      ),
      "decode Flow diagram",
    );
    assert.equal(diagram.nodes, 3);
    assert.equal(diagram.edges, 2);
    assert.match(diagram.svg, /^<svg\b/);
    const views = value(
      await readResource(
        draw._meta.ui.resourceUri,
      )(client),
      "read Flow Apps view",
    );
    assert.equal(views.length, 1);
    assert.equal(
      views[0].uri,
      "ui://plgg-flow/diagram",
    );
    assert.equal(
      views[0].mimeType,
      "text/html;profile=mcp-app",
    );
    assert.match(views[0].text, /ui\/initialize/);
  } finally {
    await close(client);
  }
});

const readTool = value(
  defineTool({
    descriptor: {
      name: "read",
      inputSchema: {
        type: "object",
        properties: { key: { type: "string" } },
        required: ["key"],
      },
      annotations: { readOnlyHint: true },
    },
    decode: (input) =>
      cast(
        input,
        asObj,
        forProp("key", asSoftStr),
      ),
    run: async ({ key }, { version }) =>
      ok({
        structuredContent: {
          key,
          revision: version,
          recordId: 7,
        },
        content: [
          {
            type: "text",
            text: "fixture result",
          },
        ],
      }),
  }),
  "register fixture tool",
);

const fixtureServer = pipe(
  defineServer({
    name: "plgg-interop",
    version: "1",
  }),
  withTool(readTool),
);
const bearer = "Bearer loopback-fixture";
const authenticate = (request) =>
  request.headers.get("Authorization") === bearer
    ? ok(some("corpd-fixture"))
    : err({ status: 401 });

// This loopback fixture only serves finite responses. Drain the Fetch body
// before writing it to node:http so the Go reader must receive EOF.
const withListener = async (
  fetchRequest,
  exercise,
) => {
  const server = createServer(
    async (incoming, outgoing) => {
      try {
        const data = await incoming.toArray();
        const response = await fetchRequest(
          new Request(
            new URL(
              incoming.url,
              "http://127.0.0.1",
            ),
            {
              method: incoming.method,
              headers: incoming.headers,
              body: Buffer.concat(data),
            },
          ),
        );
        const body = await response.arrayBuffer();
        outgoing.writeHead(
          response.status,
          Object.fromEntries(response.headers),
        );
        outgoing.end(Buffer.from(body));
      } catch (error) {
        outgoing.destroy(error);
      }
    },
  );
  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    assert.ok(
      address && typeof address === "object",
    );
    await exercise(
      `http://127.0.0.1:${address.port}/mcp`,
    );
  } finally {
    await new Promise((done) => {
      server.close(done);
      server.closeAllConnections();
    });
  }
};

const goDir = fileURLToPath(
  new URL("../go/", import.meta.url),
);
const goEnv = {
  ...process.env,
  GOTOOLCHAIN: "local",
  GOWORK: "off",
};
const hasGo = async () =>
  run("go", ["version"], {
    env: goEnv,
    timeout: 5_000,
  }).then(
    () => true,
    (error) => {
      if (error.code === "ENOENT") return false;
      throw error;
    },
  );

test("Go corpd wire client over loopback HTTP", async (t) => {
  if (!(await hasGo()))
    return t.skip(
      "Go 1.27+ executable missing on PATH",
    );
  await using fixture = await tempFixture(
    join(tmpdir(), "plgg-interop-go-"),
  );
  const binary = join(
    fixture.path,
    process.platform === "win32"
      ? "fixture.exe"
      : "fixture",
  );
  await run("go", ["build", "-o", binary, "."], {
    cwd: goDir,
    env: {
      ...goEnv,
      GOCACHE: join(fixture.path, "cache"),
    },
    timeout: 120_000,
  });
  for (const preferSse of [false, true]) {
    const media = preferSse
      ? "text/event-stream"
      : "application/json";
    await t.test(media, async () => {
      const fetchRequest = toMcpFetch(
        fixtureServer,
        { preferSse, authenticate },
      );
      await withListener(fetchRequest, (url) =>
        run(binary, [url, media], {
          timeout: 15_000,
        }),
      );
    });
  }
});

test("plgg auto uses modern Fetch without initialize", async () => {
  const handle = toMcpFetch(fixtureServer);
  const methods = [];
  await withListener(
    async (request) => {
      const { method, params } = value(
        asJsonObject(
          await request.clone().json(),
        ),
        "decode modern request",
      );
      const response = await handle(request);
      methods.push([
        method,
        request.headers.get("Mcp-Method"),
        request.headers.get(
          "MCP-Protocol-Version",
        ),
        params?._meta?.[
          "io.modelcontextprotocol/protocolVersion"
        ],
      ]);
      return response;
    },
    async (url) => {
      const client = value(
        await connectHttp(url, {
          eraMode: "auto",
        }),
        "connect modern",
      );
      try {
        assert.equal(
          client.peer.version,
          "2026-07-28",
        );
        const tools = value(
          await listTools()(client),
          "list modern tools",
        );
        assert.deepEqual(
          tools.map(({ name }) => name),
          ["read"],
        );
        const result = value(
          await callTool("read", { key: "one" })(
            client,
          ),
          "call modern tool",
        );
        assert.deepEqual(
          result.structuredContent,
          some({
            key: "one",
            revision: "2026-07-28",
            recordId: 7,
          }),
        );
      } finally {
        await close(client);
      }
    },
  );
  assert.deepEqual(
    methods,
    [
      "server/discover",
      "tools/list",
      "tools/call",
    ].map((method) => [
      method,
      method,
      "2026-07-28",
      "2026-07-28",
    ]),
  );
});
