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
  none,
  ok,
  pipe,
  some,
} from "plgg";
import { asJsonObject } from "plgg-mcp/domain/model/Json";
import {
  defineServer,
  defineTool,
  withTool,
} from "plgg-mcp/domain/model/Server";
import { toMcpFetch } from "plgg-mcp/entrypoints/web";
import { corpdWireClient } from "plgg-mcp/testkit/corpdWireClient";
import {
  readServerMessage,
  requestId,
} from "plgg-mcp/domain/usecase/serverRequest";

const run = (preferSse: boolean) => async () => {
  const tool = defineTool({
    descriptor: {
      name: "read",
      inputSchema: { type: "object" },
      annotations: { readOnlyHint: true },
    },
    decode: asJsonObject,
    run: async (args, ctx) =>
      ok({
        structuredContent: {
          ...args,
          revision: ctx.version,
        },
        content: [
          { type: "text", text: "result" },
        ],
      }),
  });
  if (isErr(tool))
    return check(
      tool.content,
      toBe("registered"),
    );

  const seen: unknown[] = [];
  const fetch = toMcpFetch(
    pipe(
      defineServer({
        name: "plgg",
        version: "1",
      }),
      withTool(tool.content),
    ),
    {
      preferSse,
      authenticate: (request) =>
        request.headers.get("Authorization") ===
        "Bearer fixture"
          ? ok(some("corpd"))
          : err({ status: 401 }),
    },
  );
  const client = corpdWireClient(
    async (request) => {
      const parsed = readServerMessage(
        await request.clone().text(),
      );
      const response = await fetch(request);
      const id = isErr(parsed)
        ? {}
        : requestId(parsed.content);
      seen.push([
        isErr(parsed)
          ? ""
          : parsed.content.content.method,
        id,
        request.headers.get(
          "MCP-Protocol-Version",
        ),
        response.status,
        response.headers.get("Content-Type"),
        response.headers.get("Mcp-Session-Id"),
      ]);
      return response;
    },
    {
      headers: {
        Authorization: "Bearer fixture",
      },
    },
  );
  const initialized = await client.initialize();
  const listed = await client.verifyTool(
    "read",
    true,
  );
  const called = await client.call("read", {
    key: "one",
  });
  const media = preferSse
    ? "text/event-stream"
    : "application/json";
  return all([
    check(isErr(initialized), toBe(false)),
    check(
      !isErr(listed) &&
        !("nextCursor" in listed.content),
      toBe(true),
    ),
    check(
      isErr(called)
        ? called.content
        : called.content.structuredContent,
      toEqual({
        key: "one",
        revision: "2025-06-18",
      }),
    ),
    check(
      seen,
      toEqual([
        [
          "initialize",
          some(1),
          "2025-06-18",
          200,
          media,
          null,
        ],
        [
          "notifications/initialized",
          none(),
          "2025-06-18",
          202,
          null,
          null,
        ],
        [
          "tools/list",
          some(3),
          "2025-06-18",
          200,
          media,
          null,
        ],
        [
          "tools/call",
          some(4),
          "2025-06-18",
          200,
          media,
          null,
        ],
      ]),
    ),
  ]);
};

test(
  "the corpd wire client negotiates exact June and calls a read-only tool over JSON",
  run(false),
);
test(
  "the corpd wire client negotiates exact June and calls a read-only tool over finite SSE",
  run(true),
);
