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
  none,
  ok,
  pipe,
  some,
} from "plgg";
import {
  type JsonObject,
  type RpcMessage,
  type ClientCapabilities,
  CLIENT_CAPABILITIES_META,
  LOG_LEVEL_META,
  MODERN_VERSION,
  PROTOCOL_VERSION_META,
  SUBSCRIPTION_ID_META,
  asJsonObject,
  defineServer,
  defineTool,
  inputRequired,
  invalidPayload,
  parseFrame,
  withStateSealer,
  withSubscriptions,
  withRequestNotifications,
  withTool,
  callTool,
  close,
  asLogLevel,
  listenSubscriptions,
  connectInProcess,
} from "plgg-mcp/index";
import { type RpcId } from "plgg-mcp/Rpc/model/RpcMessage";
import {
  connectHttp,
  inMemoryNonceStore,
  toMcpFetch,
  webCryptoStateSealer,
} from "plgg-mcp/entrypoints/web";

const url = "https://example.test/mcp";
const identity = {
  name: "interactive",
  version: "1",
};
const meta = (
  capabilities: ClientCapabilities = {},
  extra: JsonObject = {},
): JsonObject => ({
  [PROTOCOL_VERSION_META]: MODERN_VERSION,
  [CLIENT_CAPABILITIES_META]: capabilities,
  ...extra,
});
const post = (
  method: string,
  id: RpcId,
  params: JsonObject,
  {
    actor = "alice",
    accept = "application/json, text/event-stream",
    signal,
  }: Readonly<{
    actor?: string;
    accept?: string;
    signal?: AbortSignal;
  }> = {},
) =>
  new Request(url, {
    method: "POST",
    headers: {
      "Mcp-Method": method,
      "MCP-Protocol-Version": MODERN_VERSION,
      "Content-Type": "application/json",
      Accept: accept,
      "X-Test-Actor": actor,
      ...(typeof params.name === "string"
        ? { "Mcp-Name": params.name }
        : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method,
      params,
    }),
    ...(signal === undefined ? {} : { signal }),
  });
const parsed = (raw: string) => {
  const frame = parseFrame(raw);
  return isErr(frame)
    ? none()
    : some(frame.content);
};
const wire = async (res: Response) =>
  parsed(await res.text());
const result = (
  reply: Awaited<ReturnType<typeof wire>>,
) =>
  isSome(reply) &&
  reply.content.__tag === "RpcSuccess"
    ? reply.content.content.result
    : {};
const code = (
  reply: Awaited<ReturnType<typeof wire>>,
) =>
  isSome(reply) &&
  reply.content.__tag === "RpcFailure"
    ? reply.content.content.error.code
    : 0;
const sse = (
  raw: string,
): ReadonlyArray<RpcMessage> =>
  raw.split("\n\n").flatMap((event) => {
    const frame = parsed(
      event.replace(/^data: /, "").trim(),
    );
    return isSome(frame) ? [frame.content] : [];
  });
const confirmed = {
  confirm: {
    action: "accept",
    content: { approved: true },
  },
};
const contract: ClientCapabilities = {
  elicitation: { form: {} },
};
const original = {
  item: "x",
  options: { quantity: 1, unit: "box" },
};
const response = (
  state: string,
  extras: JsonObject = {},
) => ({
  name: "preview",
  arguments: original,
  _meta: meta(contract),
  requestState: state,
  inputResponses: confirmed,
  ...extras,
});
const issuance = (
  id: number,
  capabilities = contract,
) =>
  post("tools/call", id, {
    name: "preview",
    arguments: original,
    _meta: meta(capabilities),
  });

const makeTool = (
  effects: string[],
  name = "preview",
) =>
  defineTool({
    descriptor: {
      name,
      inputSchema: { type: "object" },
    },
    decode: asJsonObject,
    run: async (_args, ctx) => {
      if (!isSome(ctx.resumed))
        return ok(
          inputRequired(
            { label: "private payload" },
            {
              confirm: {
                method: "elicitation/create",
                params: {
                  message: "Proceed?",
                  requestedSchema: {
                    type: "object",
                    properties: {
                      approved: {
                        type: "boolean",
                      },
                    },
                  },
                },
              },
            },
          ),
        );
      const approval = asJsonObject(
        ctx.resumed.content.responses.confirm
          ?.content,
      );
      if (
        isErr(approval) ||
        approval.content.approved !== true
      )
        return ok({ content: [], isError: true });
      const state = asJsonObject(
        ctx.resumed.content.state,
      );
      if (isErr(state))
        return ok({ content: [], isError: true });
      effects.push(String(state.content.label));
      return ok({
        content: [],
        structuredContent: { confirmed: true },
      });
    },
  });

test("two independent Fetch servers verify and atomically consume the same sealed continuation", async () => {
  let now = 1_000;
  const clock = () => now;
  const nonceStore = inMemoryNonceStore({
    now: clock,
  });
  const key = new Uint8Array(32).fill(17);
  const a = await webCryptoStateSealer(key, {
    nonceStore,
    ttlMs: 20,
    now: clock,
  });
  const b = await webCryptoStateSealer(key, {
    nonceStore,
    ttlMs: 20,
    now: clock,
  });
  const effectsA: string[] = [];
  const effectsB: string[] = [];
  const aTool = makeTool(effectsA);
  const bTool = makeTool(effectsB);
  const otherTool = makeTool(effectsB, "other");
  if (
    isErr(a) ||
    isErr(b) ||
    isErr(aTool) ||
    isErr(bTool) ||
    isErr(otherTool)
  )
    return check(false, toBe(true));
  const options = {
    authenticate: (req: Request) => {
      const actor = req.headers.get(
        "X-Test-Actor",
      );
      return ok(
        actor === null ? none() : some(actor),
      );
    },
  };
  const one = toMcpFetch(
    pipe(
      defineServer(identity),
      withStateSealer(a.content),
      withTool(aTool.content),
    ),
    options,
  );
  const two = toMcpFetch(
    pipe(
      defineServer(identity),
      withStateSealer(b.content),
      withTool(bTool.content),
      withTool(otherTool.content),
    ),
    options,
  );
  const first = await one(issuance(1));
  const interim = result(await wire(first));
  const { requestState } = interim;
  if (typeof requestState !== "string")
    return check(
      typeof requestState,
      toBe("string"),
    );
  const position = 8;
  const tampered =
    requestState.slice(0, position) +
    (requestState[position] === "A" ? "B" : "A") +
    requestState.slice(position + 1);
  const invalid = await Promise.all([
    two(
      post("tools/call", 2, response(tampered)),
    ),
    two(
      post(
        "tools/call",
        3,
        response(requestState),
        { actor: "bob" },
      ),
    ),
    two(
      post(
        "tools/call",
        4,
        response(requestState, {
          arguments: {
            ...original,
            options: { quantity: 2, unit: "box" },
          },
        }),
      ),
    ),
    two(
      post(
        "tools/call",
        5,
        response(requestState, { name: "other" }),
      ),
    ),
    two(
      post(
        "tools/call",
        6,
        response(requestState, {
          inputResponses: {
            unexpected: confirmed.confirm,
          },
        }),
      ),
    ),
    two(
      post(
        "tools/call",
        1,
        response(requestState),
      ),
    ),
    two(
      post("tools/call", 7, {
        name: "preview",
        arguments: original,
        _meta: meta(contract),
        inputResponses: confirmed,
      }),
    ),
  ]);
  const failures = await Promise.all(
    invalid.map(wire),
  );
  const missingRetry = await two(
    post(
      "tools/call",
      8,
      response(requestState, { _meta: meta() }),
    ),
  );
  const reordered = {
    options: { unit: "box", quantity: 1 },
    item: "x",
  };
  const completed = await two(
    post(
      "tools/call",
      9,
      response(requestState, {
        arguments: reordered,
      }),
    ),
  );
  const final = result(await wire(completed));
  const replayed = await one(
    post(
      "tools/call",
      10,
      response(requestState),
    ),
  );
  const second = result(
    await wire(await one(issuance(11))),
  );
  if (typeof second.requestState !== "string")
    return check(false, toBe(true));
  const secondToken = second.requestState;
  const races = await Promise.all([
    one(
      post(
        "tools/call",
        12,
        response(secondToken),
      ),
    ),
    two(
      post(
        "tools/call",
        13,
        response(secondToken),
      ),
    ),
  ]);
  const expiring = result(
    await wire(await one(issuance(14))),
  );
  now += 20;
  const expired = await two(
    post(
      "tools/call",
      15,
      response(String(expiring.requestState)),
    ),
  );
  const preferSse = toMcpFetch(
    pipe(
      defineServer(identity),
      withStateSealer(a.content),
      withTool(aTool.content),
    ),
    { ...options, preferSse: true },
  );
  const missing = await preferSse(
    issuance(16, { elicitation: { url: {} } }),
  );
  const missingError = sse(
    await missing.text(),
  )[0];
  return all([
    check(first.status, toBe(200)),
    check(
      interim.resultType,
      toBe("input_required"),
    ),
    check(interim.ttlMs, toBe(undefined)),
    check(
      requestState.includes("private payload"),
      toBe(false),
    ),
    check(
      invalid.map(({ status }) => status),
      toEqual([
        400, 400, 400, 400, 400, 400, 400,
      ]),
    ),
    check(
      failures.map(code),
      toEqual([
        -32602, -32602, -32602, -32602, -32602,
        -32602, -32602,
      ]),
    ),
    check(missingRetry.status, toBe(400)),
    check(
      code(await wire(missingRetry)),
      toBe(-32021),
    ),
    check(
      final.structuredContent,
      toEqual({ confirmed: true }),
    ),
    check(
      code(await wire(replayed)),
      toBe(-32602),
    ),
    check(
      races.map(({ status }) => status).sort(),
      toEqual([200, 400]),
    ),
    check(
      code(await wire(expired)),
      toBe(-32602),
    ),
    check(missing.status, toBe(400)),
    check(
      missingError?.__tag === "RpcFailure"
        ? missingError.content.error.code
        : 0,
      toBe(-32021),
    ),
    check(
      [...effectsA, ...effectsB],
      toEqual([
        "private payload",
        "private payload",
      ]),
    ),
  ]);
});

test("the plgg HTTP client completes an elicitation continuation on a different server", async () => {
  const nonceStore = inMemoryNonceStore();
  const key = new Uint8Array(32).fill(31);
  const a = await webCryptoStateSealer(key, {
    nonceStore,
  });
  const b = await webCryptoStateSealer(key, {
    nonceStore,
  });
  const effectsA: string[] = [];
  const effectsB: string[] = [];
  const aTool = makeTool(effectsA);
  const bTool = makeTool(effectsB);
  if (
    isErr(a) ||
    isErr(b) ||
    isErr(aTool) ||
    isErr(bTool)
  )
    return check(false, toBe(true));
  const options = {
    authenticate: () =>
      ok(some("verified-principal")),
  };
  const one = toMcpFetch(
    pipe(
      defineServer(identity),
      withStateSealer(a.content),
      withTool(aTool.content),
    ),
    options,
  );
  const two = toMcpFetch(
    pipe(
      defineServer(identity),
      withStateSealer(b.content),
      withTool(bTool.content),
    ),
    options,
  );
  const ids: RpcId[] = [];
  const connected = await connectHttp(url, {
    fetch: async (req) => {
      if (
        req.headers.get("Mcp-Method") !==
        "tools/call"
      )
        return one(req);
      const call = parsed(
        await req.clone().text(),
      );
      if (
        isSome(call) &&
        call.content.__tag === "RpcCall"
      )
        ids.push(call.content.content.id);
      return ids.length === 1
        ? one(req)
        : two(req);
    },
    inputHandlers: {
      elicitation: async (params) =>
        params.message === "Proceed?"
          ? ok(confirmed.confirm)
          : err(
              invalidPayload("Unexpected form"),
            ),
    },
  });
  if (isErr(connected))
    return check(
      connected.content.__tag,
      toBe("connected"),
    );
  const toolResult = await callTool(
    "preview",
    original,
  )(connected.content);
  await close(connected.content);
  return all([
    check(isErr(toolResult), toBe(false)),
    check(ids.length, toBe(2)),
    check(ids[0] === ids[1], toBe(false)),
    check(effectsA, toEqual([])),
    check(effectsB, toEqual(["private payload"])),
  ]);
});

test("HTTP sends progress and filtered logs before the final response only on the requesting stream", async () => {
  const severity = asLogLevel("warning");
  if (isErr(severity))
    return check(false, toBe(true));
  const tool = defineTool({
    descriptor: {
      name: "work",
      inputSchema: { type: "object" },
    },
    decode: asJsonObject,
    run: async (_args, ctx) => {
      await ctx.reportProgress({
        progress: 1,
        total: 2,
      });
      await ctx.reportProgress({ progress: 1 });
      await ctx.log("info", "quiet");
      await ctx.log(
        "error",
        { message: "visible" },
        "work",
      );
      await ctx.reportProgress({
        progress: 2,
        total: 2,
      });
      return ok({ content: [] });
    },
  });
  if (isErr(tool))
    return check(false, toBe(true));
  const base = pipe(
    defineServer(identity),
    withTool(tool.content),
  );
  const enabled = toMcpFetch(
    withRequestNotifications({
      progress: true,
      logging: true,
    })(base),
  );
  const params = {
    name: "work",
    _meta: meta(
      {},
      {
        progressToken: 41,
        [LOG_LEVEL_META]: severity.content,
      },
    ),
  };
  const [active, plain, disabled, jsonOnly] =
    await Promise.all([
      enabled(post("tools/call", 1, params)),
      enabled(
        post("tools/call", 2, {
          name: "work",
          _meta: meta(),
        }),
      ),
      toMcpFetch(base)(
        post("tools/call", 3, params),
      ),
      enabled(
        post("tools/call", 4, params, {
          accept: "application/json",
        }),
      ),
    ]);
  const frames = sse(await active.text());
  return all([
    check(
      active.headers.get("Content-Type"),
      toBe("text/event-stream"),
    ),
    check(
      frames.map((frame) =>
        frame.__tag === "RpcNotification"
          ? frame.content.method
          : frame.__tag,
      ),
      toEqual([
        "notifications/progress",
        "notifications/message",
        "notifications/progress",
        "RpcSuccess",
      ]),
    ),
    check(
      frames.flatMap((frame) =>
        frame.__tag === "RpcNotification" &&
        isSome(frame.content.params)
          ? [frame.content.params.content]
          : [],
      ),
      toEqual([
        {
          progressToken: 41,
          progress: 1,
          total: 2,
        },
        {
          level: "error",
          data: { message: "visible" },
          logger: "work",
        },
        {
          progressToken: 41,
          progress: 2,
          total: 2,
        },
      ]),
    ),
    check(
      [plain, disabled, jsonOnly].map((res) =>
        res.headers.get("Content-Type"),
      ),
      toEqual([
        "application/json",
        "application/json",
        "application/json",
      ]),
    ),
  ]);
});

test("HTTP subscriptions acknowledge the admitted filter first, tag events and close cleanly", async () => {
  const server = pipe(
    defineServer(identity),
    withSubscriptions({
      toolsListChanged: true,
      resourceUpdates: true,
      subscribe: async function* () {
        yield {
          method:
            "notifications/prompts/list_changed",
        };
        yield {
          method:
            "notifications/tools/list_changed",
        };
        yield {
          method:
            "notifications/resources/updated",
          uri: "file:///denied",
        };
        yield {
          method:
            "notifications/resources/updated",
          uri: "file:///requested",
        };
        yield {
          method:
            "notifications/resources/updated",
          uri: "file:///unrequested",
        };
      },
      authorize: (event) =>
        event.method !==
          "notifications/resources/updated" ||
        event.uri !== "file:///denied",
    }),
  );
  const params = {
    _meta: meta(),
    notifications: {
      toolsListChanged: true,
      promptsListChanged: true,
      resourceSubscriptions: [
        "file:///requested",
        "file:///denied",
      ],
    },
  };
  const served = toMcpFetch(server);
  const res = await served(
    post(
      "subscriptions/listen",
      "listen",
      params,
    ),
  );
  const frames = sse(await res.text());
  const notices = frames.flatMap((frame) =>
    frame.__tag === "RpcNotification" &&
    isSome(frame.content.params)
      ? [
          [
            frame.content.method,
            frame.content.params.content,
          ],
        ]
      : [],
  );
  const last = frames[frames.length - 1];
  const noStream = await served(
    post("subscriptions/listen", 2, params, {
      accept: "application/json",
    }),
  );
  const off = await toMcpFetch(
    defineServer(identity),
  )(post("subscriptions/listen", 3, params));
  const discovery = result(
    await wire(
      await served(
        post("server/discover", 4, {
          _meta: meta(),
        }),
      ),
    ),
  );
  const tag = {
    [SUBSCRIPTION_ID_META]: "listen",
  };
  return all([
    check(
      res.headers.get("Content-Type"),
      toBe("text/event-stream"),
    ),
    check(
      notices,
      toEqual([
        [
          "notifications/subscriptions/acknowledged",
          {
            notifications: {
              toolsListChanged: true,
              resourceSubscriptions: [
                "file:///requested",
              ],
            },
            _meta: tag,
          },
        ],
        [
          "notifications/tools/list_changed",
          { _meta: tag },
        ],
        [
          "notifications/resources/updated",
          {
            uri: "file:///requested",
            _meta: tag,
          },
        ],
      ]),
    ),
    check(
      last?.__tag === "RpcSuccess"
        ? last.content.result
        : {},
      toEqual({
        resultType: "complete",
        _meta: {
          ...tag,
          "io.modelcontextprotocol/serverInfo":
            identity,
        },
      }),
    ),
    check(noStream.status, toBe(406)),
    check(off.status, toBe(404)),
    check(
      discovery.capabilities,
      toEqual({
        tools: { listChanged: true },
        resources: { subscribe: true },
      }),
    ),
  ]);
});

test("cancelling an HTTP listen stream aborts its subscription source", async () => {
  let started = () => {};
  let stopped = () => {};
  const opening = new Promise<void>((resolve) => {
    started = resolve;
  });
  const stopping = new Promise<void>(
    (resolve) => {
      stopped = resolve;
    },
  );
  const server = withSubscriptions({
    toolsListChanged: true,
    subscribe: async function* (_filter, ctx) {
      try {
        await new Promise<void>((resolve) => {
          if (ctx.signal.aborted) resolve();
          else
            ctx.signal.addEventListener(
              "abort",
              () => resolve(),
              { once: true },
            );
          started();
        });
      } finally {
        stopped();
      }
    },
  })(defineServer(identity));
  const res = await toMcpFetch(server)(
    post("subscriptions/listen", 1, {
      _meta: meta(),
      notifications: { toolsListChanged: true },
    }),
  );
  const reader = res.body?.getReader();
  if (reader === undefined)
    return check(false, toBe(true));
  const first = await reader.read();
  await opening;
  await reader.cancel();
  await stopping;
  reader.releaseLock();
  return check(
    new TextDecoder()
      .decode(first.value)
      .includes(
        "notifications/subscriptions/acknowledged",
      ),
    toBe(true),
  );
});

test("plgg listens over Fetch and in-process and returns the acknowledged filter on completion", async () => {
  const server = withSubscriptions({
    toolsListChanged: true,
    subscribe: async function* () {
      yield {
        method:
          "notifications/tools/list_changed",
      };
      yield {
        method:
          "notifications/resources/list_changed",
      };
    },
  })(defineServer(identity));
  const fetch = toMcpFetch(server);
  const http = await connectHttp(url, {
    fetch,
    maxResponseBytes: 512,
  });
  const local = await connectInProcess(server);
  if (isErr(http) || isErr(local))
    return check(false, toBe(true));
  const clients = [http.content, local.content];
  const observed = await Promise.all(
    clients.map(async (client) => {
      const events: string[] = [];
      const completed = await listenSubscriptions(
        {
          toolsListChanged: true,
          resourcesListChanged: true,
        },
        {
          onAcknowledged: ({
            toolsListChanged,
          }) => {
            events.push(
              "ack " + String(toolsListChanged),
            );
          },
          onEvent: ({ method }) => {
            events.push(method);
          },
        },
      )(client);
      await close(client);
      return {
        events,
        accepted: completed.content,
      };
    }),
  );
  return check(
    observed,
    toEqual([
      {
        events: [
          "ack true",
          "notifications/tools/list_changed",
        ],
        accepted: { toolsListChanged: true },
      },
      {
        events: [
          "ack true",
          "notifications/tools/list_changed",
        ],
        accepted: { toolsListChanged: true },
      },
    ]),
  );
});
