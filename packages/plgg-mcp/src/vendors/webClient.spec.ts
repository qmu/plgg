import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import { isErr, ok, pipe, some } from "plgg";
import {
  type JsonObject,
  type RpcCall,
  MODERN_VERSION,
  asJsonObject,
  bearerTokenAuth,
  callTool,
  close,
  defineServer,
  defineTool,
  discover,
  getPrompt,
  listPrompts,
  listTools,
  parseFrame,
  readResource,
  staticHeadersAuth,
  withTool,
} from "plgg-mcp";
import {
  connectHttp,
  toMcpFetch,
} from "plgg-mcp/entrypoints/web";

const endpoint = "https://client.test/mcp";
const info: JsonObject = {
  resultType: "complete",
  supportedVersions: [MODERN_VERSION],
  capabilities: {
    tools: {},
    resources: {},
    prompts: {},
  },
};
const reply = (
  frame: RpcCall,
  result: JsonObject,
) =>
  Response.json({
    jsonrpc: "2.0",
    id: frame.content.id,
    result,
  });
const withCall =
  (
    handler: (
      frame: RpcCall,
      request: Request,
    ) => Response | Promise<Response>,
  ) =>
  async (request: Request) => {
    const parsed = parseFrame(
      await request.text(),
    );
    return isErr(parsed) ||
      parsed.content.__tag !== "RpcCall"
      ? new Response(null, { status: 202 })
      : handler(parsed.content, request);
  };
const params = (frame: RpcCall) =>
  frame.content.params.__tag === "Some"
    ? frame.content.params.content
    : {};
const tool = (name: string) => ({
  name,
  inputSchema: { type: "object" },
});
const textResult = {
  content: [{ type: "text", text: "done" }],
};

test("modern calls use schema mirrors and explicit hints without replay", async () => {
  const echo = defineTool({
    descriptor: {
      name: "echo",
      inputSchema: {
        type: "object",
        properties: {
          nested: {
            type: "object",
            properties: {
              label: {
                type: "string",
                "x-mcp-header": "Label",
              },
            },
          },
        },
      },
    },
    decode: asJsonObject,
    run: async (args) =>
      ok({
        content: [{ type: "text", text: "ok" }],
        structuredContent: args,
      }),
  });
  if (isErr(echo))
    return check(
      echo.content,
      toBe("registered"),
    );
  const dispatch = toMcpFetch(
    pipe(
      defineServer({
        name: "server",
        version: "1",
      }),
      withTool(echo.content),
    ),
  );
  const calls: Array<string | null> = [];
  const client = await connectHttp(endpoint, {
    fetch: async (request) => {
      if (
        request.headers.get("mcp-method") ===
        "tools/call"
      )
        calls.push(
          request.headers.get("mcp-param-label"),
        );
      return dispatch(request);
    },
  });
  if (isErr(client))
    return check(
      client.content,
      toBe("connected"),
    );
  const args = { nested: { label: " 日本 " } };
  try {
    const cold = await callTool(
      "echo",
      args,
    )(client.content);
    const hint = await callTool("echo", args, {
      headerParams: [
        {
          name: "Label",
          path: ["nested", "label"],
          type: "string",
        },
      ],
    })(client.content);
    const listed = await listTools()(
      client.content,
    );
    const warm = await callTool(
      "echo",
      args,
    )(client.content);
    return all([
      check(
        isErr(cold) &&
          cold.content.__tag ===
            "RemoteRpcError" &&
          cold.content.content.code,
        toBe(-32020),
      ),
      check(isErr(hint), toBe(false)),
      check(isErr(listed), toBe(false)),
      check(
        isErr(warm)
          ? warm.content
          : warm.content.structuredContent,
        toEqual(some(args)),
      ),
      check(
        calls,
        toEqual([
          null,
          "=?base64?IOaXpeacrCA=?=",
          "=?base64?IOaXpeacrCA=?=",
        ]),
      ),
    ]);
  } finally {
    await close(client.content);
  }
});

test("result cache honors private credential identity, public reuse and fresh TTLs", async () => {
  let token = "one";
  const visits: string[] = [];
  const result = await connectHttp(endpoint, {
    auth: bearerTokenAuth(async () => ok(token)),
    fetch: withCall((frame, request) => {
      const method = frame.content.method;
      if (method === "server/discover")
        return reply(frame, {
          ...info,
          cacheScope: "public",
          ttlMs: 10_000,
        });
      const auth =
        request.headers.get("authorization") ??
        "";
      const uri = params(frame).uri;
      if (typeof uri !== "string")
        return new Response(null, {
          status: 400,
        });
      visits.push(`${uri} ${auth}`);
      return reply(frame, {
        resultType: "complete",
        contents: [
          {
            uri,
            text:
              uri === "public" ? "common" : auth,
          },
        ],
        ttlMs:
          uri === "stale"
            ? 0
            : uri === "short"
              ? 10
              : 10_000,
        cacheScope:
          uri === "public" ? "public" : "private",
      });
    }),
  });
  if (isErr(result))
    return check(
      result.content,
      toBe("connected"),
    );
  const client = result.content;
  try {
    await discover()(client);
    await readResource("private")(client);
    await readResource("private")(client);
    await readResource("public")(client);
    token = "two";
    const changed =
      await readResource("private")(client);
    const shared =
      await readResource("public")(client);
    await readResource("stale")(client);
    await readResource("stale")(client);
    await readResource("short")(client);
    await new Promise((resolve) =>
      setTimeout(resolve, 15),
    );
    await readResource("short")(client);
    return all([
      check(
        changed.content,
        toEqual([
          { uri: "private", text: "Bearer two" },
        ]),
      ),
      check(
        shared.content,
        toEqual([
          { uri: "public", text: "common" },
        ]),
      ),
      check(
        visits,
        toEqual([
          "private Bearer one",
          "public Bearer one",
          "private Bearer two",
          "stale Bearer two",
          "stale Bearer two",
          "short Bearer two",
          "short Bearer two",
        ]),
      ),
    ]);
  } finally {
    await close(client);
  }
});

test("paged tools preserve cursor order and enforce page, item and loop limits", async () => {
  const fetch = withCall((frame) =>
    frame.content.method === "server/discover"
      ? reply(frame, info)
      : params(frame).cursor === "again"
        ? reply(frame, {
            tools: [tool("b")],
            nextCursor: "again",
          })
        : reply(frame, {
            tools: [tool("a")],
            nextCursor: "again",
          }),
  );
  const limited = await connectHttp(endpoint, {
    fetch,
    maxListPages: 1,
  });
  const looped = await connectHttp(endpoint, {
    fetch,
  });
  const itemLimit = await connectHttp(endpoint, {
    maxListItems: 1,
    fetch: withCall((frame) =>
      frame.content.method === "server/discover"
        ? reply(frame, info)
        : reply(
            frame,
            params(frame).cursor === "done"
              ? { tools: [tool("b")] }
              : {
                  tools: [tool("a")],
                  nextCursor: "done",
                },
          ),
    ),
  });
  if (
    isErr(limited) ||
    isErr(looped) ||
    isErr(itemLimit)
  )
    return check(
      [limited, looped, itemLimit].some(isErr),
      toBe(false),
    );
  try {
    const limitedList = await listTools()(
      limited.content,
    );
    const loopedList = await listTools()(
      looped.content,
    );
    const overItems = await listTools()(
      itemLimit.content,
    );
    return all([
      check(
        isErr(limitedList) &&
          limitedList.content.__tag,
        toBe("PaginationLimitExceeded"),
      ),
      check(
        isErr(loopedList) &&
          loopedList.content.__tag,
        toBe("InvalidWirePayload"),
      ),
      check(
        isErr(overItems) &&
          overItems.content.__tag,
        toBe("PaginationLimitExceeded"),
      ),
    ]);
  } finally {
    await Promise.all([
      close(limited.content),
      close(looped.content),
      close(itemLimit.content),
    ]);
  }
});

test("MRTR handles form, roots and sampling, echoes state and keeps retries out of the cache", async () => {
  const seen: JsonObject[] = [];
  let handled = 0;
  const sample = {
    role: "assistant",
    model: "fixture",
    content: { type: "text", text: "sampled" },
  };
  const result = await connectHttp(endpoint, {
    inputHandlers: {
      elicitation: async () => {
        handled++;
        return ok({
          action: "accept",
          content: { choice: "yes" },
        });
      },
      sampling: async () => ok(sample),
      roots: async () =>
        ok({
          roots: [{ uri: "file:///selected" }],
        }),
    },
    fetch: withCall((frame) => {
      if (
        frame.content.method === "server/discover"
      )
        return reply(frame, info);
      const body = params(frame);
      seen.push({
        id: frame.content.id,
        ...body,
      });
      if (body.requestState === "next")
        return reply(frame, {
          contents: [
            { uri: "one", blob: "YQ==" },
          ],
          ttlMs: 10_000,
          cacheScope: "public",
        });
      if (body.requestState === "opaque α")
        return reply(frame, {
          resultType: "input_required",
          requestState: "next",
        });
      return reply(frame, {
        resultType: "input_required",
        requestState: "opaque α",
        inputRequests: {
          form: {
            method: "elicitation/create",
            params: {
              mode: "form",
              message: "Choose",
              requestedSchema: { type: "object" },
            },
          },
          roots: { method: "roots/list" },
          sample: {
            method: "sampling/createMessage",
            params: {
              maxTokens: 12,
              messages: [
                {
                  role: "user",
                  content: {
                    type: "text",
                    text: "Example",
                  },
                },
              ],
            },
          },
        },
      });
    }),
  });
  if (isErr(result))
    return check(
      result.content,
      toBe("connected"),
    );
  const client = result.content;
  try {
    const one = await readResource("one")(client);
    const two = await readResource("one")(client);
    return all([
      check(
        one.content,
        toEqual([{ uri: "one", blob: "YQ==" }]),
      ),
      check(two, toEqual(one)),
      check(handled, toBe(2)),
      check(
        seen.map(({ id, uri, requestState }) => [
          id,
          uri,
          requestState,
        ]),
        toEqual([
          [2, "one", undefined],
          [3, "one", "opaque α"],
          [4, "one", "next"],
          [5, "one", undefined],
          [6, "one", "opaque α"],
          [7, "one", "next"],
        ]),
      ),
      check(
        seen[1]?.inputResponses,
        toEqual({
          form: {
            action: "accept",
            content: { choice: "yes" },
          },
          roots: {
            roots: [{ uri: "file:///selected" }],
          },
          sample,
        }),
      ),
      check(
        seen[2]?.inputResponses,
        toBe(undefined),
      ),
    ]);
  } finally {
    await close(client);
  }
});

test("MRTR refuses unconfigured handlers and caps state-only retries", async () => {
  const fetch = withCall((frame) =>
    frame.content.method === "server/discover"
      ? reply(frame, info)
      : reply(
          frame,
          params(frame).name === "roots"
            ? {
                resultType: "input_required",
                inputRequests: {
                  r: { method: "roots/list" },
                },
              }
            : {
                resultType: "input_required",
                requestState: "again",
              },
        ),
  );
  const result = await connectHttp(endpoint, {
    fetch,
    maxMrtrRoundTrips: 1,
  });
  if (isErr(result))
    return check(
      result.content,
      toBe("connected"),
    );
  const client = result.content;
  try {
    const missing =
      await callTool("roots")(client);
    const limited =
      await callTool("state")(client);
    return all([
      check(
        isErr(missing) && missing.content.__tag,
        toBe("MrtrHandlerMissing"),
      ),
      check(
        isErr(limited) && limited.content.__tag,
        toBe("MrtrLimitExceeded"),
      ),
    ]);
  } finally {
    await close(client);
  }
});

test("prompt list and get decode now and mirror the prompt name", async () => {
  const names: Array<string | null> = [];
  const result = await connectHttp(endpoint, {
    fetch: withCall((frame, request) => {
      switch (frame.content.method) {
        case "server/discover":
          return reply(frame, info);
        case "prompts/list":
          return reply(frame, {
            prompts: [
              {
                name: "prepare",
                arguments: [
                  {
                    name: "value",
                    required: true,
                  },
                ],
              },
            ],
          });
        default:
          names.push(
            request.headers.get("mcp-name"),
          );
          return reply(frame, {
            messages: [
              {
                role: "user",
                content: {
                  type: "text",
                  text: "prepared",
                },
              },
            ],
          });
      }
    }),
  });
  if (isErr(result))
    return check(
      result.content,
      toBe("connected"),
    );
  try {
    const prompts = await listPrompts()(
      result.content,
    );
    const prompt = await getPrompt("prepare", {
      value: "v",
    })(result.content);
    return all([
      check(
        prompts.content,
        toEqual([
          {
            name: "prepare",
            arguments: [
              { name: "value", required: true },
            ],
          },
        ]),
      ),
      check(
        prompt.content,
        toEqual({
          messages: [
            {
              role: "user",
              content: {
                type: "text",
                text: "prepared",
              },
            },
          ],
        }),
      ),
      check(names, toEqual(["prepare"])),
    ]);
  } finally {
    await close(result.content);
  }
});

test("legacy session is echoed, expired on 404 and never replays the call", async () => {
  const methods: Array<
    [string | null, string | null]
  > = [];
  const result = await connectHttp(endpoint, {
    eraMode: "2025-11-25",
    fetch: async (request) => {
      const wire = parseFrame(
        await request.text(),
      );
      if (isErr(wire))
        return new Response(null, {
          status: 400,
        });
      const frame = wire.content;
      if (frame.__tag === "RpcNotification") {
        methods.push([
          frame.content.method,
          request.headers.get("mcp-session-id"),
        ]);
        return new Response(null, {
          status: 202,
        });
      }
      if (frame.__tag !== "RpcCall")
        return new Response(null, {
          status: 400,
        });
      methods.push([
        frame.content.method,
        request.headers.get("mcp-session-id"),
      ]);
      return frame.content.method === "initialize"
        ? Response.json(
            {
              jsonrpc: "2.0",
              id: frame.content.id,
              result: {
                protocolVersion: "2025-11-25",
                capabilities: {},
              },
            },
            {
              headers: {
                "Mcp-Session-Id": "owned-session",
              },
            },
          )
        : new Response(null, { status: 404 });
    },
  });
  if (isErr(result))
    return check(
      result.content,
      toBe("connected"),
    );
  const one = await callTool("echo")(
    result.content,
  );
  const two = await callTool("echo")(
    result.content,
  );
  await close(result.content);
  return all([
    check(
      isErr(one) && one.content.__tag,
      toBe("SessionExpired"),
    ),
    check(two, toEqual(one)),
    check(
      methods,
      toEqual([
        ["initialize", null],
        [
          "notifications/initialized",
          "owned-session",
        ],
        ["tools/call", "owned-session"],
      ]),
    ),
  ]);
});

test("401 exposes the challenge and calls the provider once without downgrade", async () => {
  const challenges: unknown[] = [];
  const calls: unknown[] = [];
  const challenge =
    'Bearer realm="example", resource_metadata="https://client.test/meta"';
  const result = await connectHttp(endpoint, {
    auth: {
      ...staticHeadersAuth({
        Authorization: "Bearer initial",
      }),
      onUnauthorized: (found) => {
        challenges.push(found);
      },
    },
    fetch: async (request) => {
      calls.push([
        request.headers.get("authorization"),
        request.redirect,
      ]);
      return new Response(null, {
        status: 401,
        headers: {
          "WWW-Authenticate": challenge,
        },
      });
    },
  });
  return all([
    check(
      isErr(result) && result.content.__tag,
      toBe("Unauthorized"),
    ),
    check(
      challenges,
      toEqual([
        {
          status: 401,
          wwwAuthenticate: some(challenge),
        },
      ]),
    ),
    check(
      calls,
      toEqual([["Bearer initial", "manual"]]),
    ),
  ]);
});

test("HTTP abort cancels an in-flight SSE reader and redirects are refused", async () => {
  const abort = new AbortController();
  let cancelled = false;
  const result = await connectHttp(endpoint, {
    fetch: withCall((frame) => {
      if (
        frame.content.method === "server/discover"
      )
        return reply(frame, info);
      return new Response(
        new ReadableStream<Uint8Array>({
          start: () => {
            setTimeout(() => abort.abort(), 20);
          },
          cancel: () => {
            cancelled = true;
          },
        }),
        {
          headers: {
            "content-type": "text/event-stream",
          },
        },
      );
    }),
  });
  if (isErr(result))
    return check(
      result.content,
      toBe("connected"),
    );
  const call = await callTool(
    "echo",
    {},
    { signal: abort.signal },
  )(result.content);
  await close(result.content);
  const redirect = await connectHttp(endpoint, {
    fetch: async () =>
      new Response(JSON.stringify(textResult), {
        status: 302,
        headers: {
          location: "https://elsewhere.test",
        },
      }),
  });
  return all([
    check(
      isErr(call) && call.content.__tag,
      toBe("RequestCancelled"),
    ),
    check(cancelled, toBe(true)),
    check(
      isErr(redirect) && redirect.content.__tag,
      toBe("TransportFailure"),
    ),
  ]);
});

test("HTTP preserves modern negotiation errors and rejects wrong response IDs", async () => {
  const methods: string[] = [];
  const modernError = await connectHttp(
    endpoint,
    {
      fetch: withCall((frame) => {
        methods.push(frame.content.method);
        return Response.json(
          {
            jsonrpc: "2.0",
            error: {
              code: -32020,
              message: "mirror mismatch",
            },
          },
          { status: 400 },
        );
      }),
    },
  );
  const wrongId = await connectHttp(endpoint, {
    fetch: withCall(() =>
      Response.json({
        jsonrpc: "2.0",
        id: "other",
        result: info,
      }),
    ),
  });
  return all([
    check(
      isErr(modernError) &&
        modernError.content.__tag,
      toBe("RemoteRpcError"),
    ),
    check(
      isErr(wrongId) && wrongId.content.__tag,
      toBe("InvalidWirePayload"),
    ),
    check(methods, toEqual(["server/discover"])),
  ]);
});

test("SSE accepts a notification before the final reply and closes the reader", async () => {
  let cancelled = false;
  const result = await connectHttp(endpoint, {
    fetch: withCall((frame) => {
      if (
        frame.content.method === "server/discover"
      )
        return reply(frame, info);
      return new Response(
        new ReadableStream<Uint8Array>({
          start: (controller) => {
            const notice = {
              jsonrpc: "2.0",
              method: "notifications/progress",
              params: {
                progress: 1,
                progressToken: "key",
              },
            };
            const complete = {
              jsonrpc: "2.0",
              id: frame.content.id,
              result: textResult,
            };
            const encoder = new TextEncoder();
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify(notice)}\r\n\r`,
              ),
            );
            controller.enqueue(
              encoder.encode(
                `\ndata: ${JSON.stringify(complete)}\r\n\r\n`,
              ),
            );
          },
          cancel: () => {
            cancelled = true;
          },
        }),
        {
          headers: {
            "content-type": "text/event-stream",
          },
        },
      );
    }),
  });
  if (isErr(result))
    return check(
      result.content,
      toBe("connected"),
    );
  try {
    const call = await callTool("echo")(
      result.content,
    );
    return all([
      check(
        !isErr(call) && call.content.content,
        toEqual(textResult.content),
      ),
      check(cancelled, toBe(true)),
    ]);
  } finally {
    await close(result.content);
  }
});

test("tools/list collects a successful second page with an opaque cursor", async () => {
  const cursor = " cursor/🔗 ";
  const fetch = withCall((frame) =>
    frame.content.method === "server/discover"
      ? reply(frame, info)
      : params(frame).cursor === cursor
        ? reply(frame, {
            tools: [tool("second")],
          })
        : reply(frame, {
            tools: [tool("first")],
            nextCursor: cursor,
          }),
  );
  const result = await connectHttp(endpoint, {
    fetch,
  });
  if (isErr(result))
    return check(
      result.content,
      toBe("connected"),
    );
  try {
    const listed = await listTools()(
      result.content,
    );
    return check(
      listed.content,
      toEqual([tool("first"), tool("second")]),
    );
  } finally {
    await close(result.content);
  }
});
