import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import { isErr, ok, some, tryCatch } from "plgg";
import {
  callTool,
  close,
  listTools,
  listenSubscriptions,
} from "plgg-mcp";
import { connectStdio } from "plgg-mcp/entrypoints/node";

const script = `
const { createInterface } = require("node:readline");
const seen = [];
const cancellations = [];
const reverse = {};
const send = (frame) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...frame }) + "\\n");
const success = (id, result) => send({ id, result });
const failed = (id, code) => send({ id, error: { code, message: "fixture error" } });
let initialized = false;
let reverseTarget;
let initializing;
createInterface({ input: process.stdin }).on("line", (line) => {
  const frame = JSON.parse(line);
  const { id, method, params, result, error } = frame;
  if (!method) {
    if (id === "boot") {
      if (error) failed(initializing, error.code);
      else success(initializing, { protocolVersion: "2025-11-25", capabilities: { tools: {} } });
      return;
    }
    reverse[id] = result ?? error.code;
    if (Object.keys(reverse).length === 4) success(reverseTarget, { content: [], structuredContent: reverse });
    return;
  }
  seen.push([method, id ?? null]);
  switch (method) {
    case "server/discover":
      failed(id, -32002);
      break;
    case "initialize":
      initializing = id;
      send({ id: "boot", method: "ping" });
      break;
    case "notifications/initialized":
      initialized = true;
      break;
    case "notifications/cancelled":
      cancellations.push(params.requestId);
      success(params.requestId, { content: [] });
      break;
    case "tools/list":
      if (!initialized) {
        failed(id, -32002);
        break;
      }
      success(id, { tools: [{ name: "echo", inputSchema: { type: "object" } }] });
      break;
    case "tools/call":
      if (params.name === "stall") break;
      if (params.name === "reverse") {
        reverseTarget = id;
        send({ id: "ping", method: "ping" });
        send({ id: "unknown", method: "unconfigured" });
        send({ id: "form", method: "elicitation/create", params: { message: "Choose", requestedSchema: { type: "object" } } });
        send({ id: "roots", method: "roots/list" });
        break;
      }
      success(id, { content: [], structuredContent: {
        seen, cancellations, pid: process.pid,
        ambient: process.env.PLGG_STDIO_TEST_SECRET ?? null, explicit: process.env.PLGG_EXPLICIT
      } });
      break;
  }
});
`;

test("stdio probes with fresh IDs, multiplexes reverse requests and reaps the child", async () => {
  process.env.PLGG_STDIO_TEST_SECRET = "ambient";
  const result = await connectStdio(
    process.execPath,
    {
      args: ["-e", script],
      env: { PLGG_EXPLICIT: "passed" },
      inputHandlers: {
        elicitation: async () =>
          ok({ action: "decline" }),
      },
    },
  ).finally(() => {
    delete process.env.PLGG_STDIO_TEST_SECRET;
  });
  if (isErr(result))
    return check(
      result.content,
      toBe("connected"),
    );
  const client = result.content;
  const abort = new AbortController();
  try {
    const listed = await listTools()(client);
    const stalled = callTool(
      "stall",
      {},
      { signal: abort.signal },
    )(client);
    const timer = setTimeout(
      () => abort.abort(),
      30,
    );
    const cancelled = await stalled.finally(() =>
      clearTimeout(timer),
    );
    const reversed =
      await callTool("reverse")(client);
    const state = await callTool("echo")(client);
    const body =
      !isErr(state) &&
      state.content.structuredContent.__tag ===
        "Some"
        ? state.content.structuredContent.content
        : {};
    const stateObject =
      body === null ||
      typeof body !== "object" ||
      Array.isArray(body)
        ? {}
        : body;
    const checks = [
      check(
        client.peer.version,
        toBe("2025-11-25"),
      ),
      check(
        listed.content,
        toEqual([
          {
            name: "echo",
            inputSchema: { type: "object" },
          },
        ]),
      ),
      check(
        isErr(cancelled) &&
          cancelled.content.__tag,
        toBe("RequestCancelled"),
      ),
      check(
        !isErr(reversed) &&
          reversed.content.structuredContent,
        toEqual(
          some({
            ping: {},
            unknown: -32601,
            form: { action: "decline" },
            roots: -32601,
          }),
        ),
      ),
    ];
    const decoded = Object.entries(stateObject);
    const fields = new Map(decoded);
    const pid = fields.get("pid");
    await close(client);
    const alive =
      typeof pid === "number" &&
      !isErr(
        tryCatch(() => process.kill(pid, 0))(
          undefined,
        ),
      );
    return all([
      ...checks,
      check(
        fields.get("seen"),
        toEqual([
          ["server/discover", 1],
          ["initialize", 2],
          ["notifications/initialized", null],
          ["tools/list", 3],
          ["tools/call", 4],
          ["notifications/cancelled", null],
          ["tools/call", 5],
          ["tools/call", 6],
        ]),
      ),
      check(
        fields.get("cancellations"),
        toEqual([4]),
      ),
      check(fields.get("ambient"), toBe(null)),
      check(
        fields.get("explicit"),
        toBe("passed"),
      ),
      check(typeof pid === "number", toBe(true)),
      check(alive, toBe(false)),
    ]);
  } finally {
    await close(client);
  }
});

test("stdio rejects oversized output and cleans up when connect fails", async () => {
  const result = await connectStdio(
    process.execPath,
    {
      args: [
        "-e",
        'process.stdout.write("x".repeat(1024) + "\\n"); process.stdin.resume()',
      ],
      maxLineBytes: 512,
    },
  );
  return check(
    isErr(result) && result.content.__tag,
    toBe("InvalidWirePayload"),
  );
});

test("stdio falls back after a silent probe and escalates shutdown for a stubborn process", async () => {
  const result = await connectStdio(
    process.execPath,
    {
      args: [
        "-e",
        `
      const readline = require("node:readline");
      process.on("SIGTERM", () => {});
      setInterval(() => {}, 1000);
      readline.createInterface({ input: process.stdin }).on("line", (line) => {
        const { id, method } = JSON.parse(line);
        if (method === "initialize") {
          console.log(JSON.stringify({ jsonrpc: "2.0", id, result: {
            protocolVersion: "2025-11-25", capabilities: {},
            serverInfo: { name: String(process.pid), version: "1" }
          } }));
        }
      });
    `,
      ],
      probeTimeoutMs: 60,
      shutdownGraceMs: 50,
    },
  );
  if (isErr(result))
    return check(
      result.content,
      toBe("connected"),
    );
  const serverInfo =
    result.content.peer.serverInfo;
  await close(result.content);
  const alive =
    serverInfo.__tag === "Some" &&
    !isErr(
      tryCatch(() =>
        process.kill(
          Number(serverInfo.content.name),
          0,
        ),
      )(undefined),
    );
  return all([
    check(
      result.content.peer.version,
      toBe("2025-11-25"),
    ),
    check(serverInfo.__tag, toBe("Some")),
    check(alive, toBe(false)),
  ]);
});

test("stdio routes concurrent subscription notifications by the acknowledged ID", async () => {
  const result = await connectStdio(
    process.execPath,
    {
      args: [
        "-e",
        `
      const { createInterface } = require("node:readline");
      const send = (frame) => process.stdout.write(JSON.stringify({jsonrpc: "2.0", ...frame}) + "\\n");
      const pending = [];
      createInterface({input: process.stdin}).on("line", (line) => {
        const {id, method, params} = JSON.parse(line);
        if (method === "server/discover") {
          send({id, result: {resultType: "complete", supportedVersions: ["2026-07-28"], capabilities: {tools: {listChanged: true}, resources: {subscribe: true}}, cacheScope: "private", ttlMs: 0}});
        }
        if (method === "subscriptions/listen") {
          const notifications = params.notifications;
          const _meta = {"io.modelcontextprotocol/subscriptionId": id};
          pending.push({id, notifications, _meta});
          if (pending.length !== 2) return;
          pending.forEach(({notifications, _meta}) => send({method: "notifications/subscriptions/acknowledged", params: {notifications, _meta}}));
          pending.reverse().forEach(({id, notifications, _meta}) => {
            if (notifications.toolsListChanged) send({method: "notifications/tools/list_changed", params: {_meta}});
            else send({method: "notifications/resources/updated", params: {_meta, uri: notifications.resourceSubscriptions[0]}});
            send({id, result: {resultType: "complete", _meta}});
          });
        }
      });
    `,
      ],
    },
  );
  if (isErr(result))
    return check(false, toBe(true));
  const client = result.content;
  const tools: string[] = [];
  const resources: string[] = [];
  const subscriptions = await Promise.all([
    listenSubscriptions(
      { toolsListChanged: true },
      {
        onEvent: ({ method }) => {
          tools.push(method);
        },
      },
    )(client),
    listenSubscriptions(
      {
        resourceSubscriptions: ["file:///watch"],
      },
      {
        onEvent: ({ method }) => {
          resources.push(method);
        },
      },
    )(client),
  ]).finally(() => close(client));
  return all([
    check(subscriptions.some(isErr), toBe(false)),
    check(
      tools,
      toEqual([
        "notifications/tools/list_changed",
      ]),
    ),
    check(
      resources,
      toEqual([
        "notifications/resources/updated",
      ]),
    ),
  ]);
});
