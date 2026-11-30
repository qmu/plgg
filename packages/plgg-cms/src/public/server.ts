import { randomUUID } from "node:crypto";
import { publicIndex } from "plgg-cms/content/Query/usecase/publicIndex";
import { tools } from "plgg-cms/content/Schema/publicTools";
import {
  ok,
  err,
  pipe,
  isErr,
  type Result,
} from "plgg";
import { dispatchHttp } from "plgg-mcp";
import {
  web,
  get,
  post,
  toFetch,
  statusOf,
  textResponse,
  type Context,
} from "plggpress/framework";
const parseBody = (
  text: string,
): Result<unknown, string> => {
  try {
    const frame: unknown = JSON.parse(text);
    return ok(frame);
  } catch {
    return err("Parse error");
  }
};
const record = (
  v: unknown,
): v is Record<string, unknown> =>
  typeof v === "object" &&
  v !== null &&
  !Array.isArray(v);
const resultCount = (body: unknown) => {
  if (!record(body) || !record(body.result))
    return 0;
  if (Array.isArray(body.result.tools))
    return body.result.tools.length;
  const data = body.result.structuredContent;
  return record(data)
    ? Array.isArray(data.results)
      ? data.results.length
      : Array.isArray(data.collections)
        ? data.collections.length
        : 1
    : 0;
};
export const publicServer = (
  file: string,
  expected: number,
  origins: readonly string[],
) => {
  try {
    const index = publicIndex(file, expected);
    if (isErr(index)) return index;
    const {
      ready,
      invoke,
      close,
      version,
      count,
    } = index.content;
    const send = (
      status: number,
      body: unknown,
      headers: Record<string, string> = {},
    ) =>
      ok(
        textResponse(
          JSON.stringify(body) ?? "",
          statusOf(status),
          {
            "content-type": "application/json",
            "cache-control": "no-store",
            ...headers,
          },
        ),
      );
    const denied = (c: Context) =>
      "origin" in c.req.headers &&
      (c.req.headers.origin === "null" ||
        !origins.includes(
          c.req.headers.origin ?? "",
        ));
    // Admission and release bracket each in-flight HTTP operation.
    let active = 0;
    const handle = async (c: Context) => {
      if (denied(c)) return send(403, {});
      if (!ready) return send(503, {});
      if (active >= 16)
        return send(
          429,
          {},
          { "retry-after": "1" },
        );
      if (
        c.req.headers["content-type"]
          ?.split(";")[0]
          ?.trim() !== "application/json"
      )
        return send(415, {});
      if (
        c.req.headers.accept &&
        !/(application\/json|\*\/\*)/.test(
          c.req.headers.accept,
        )
      )
        return send(406, {});
      if (Buffer.byteLength(c.req.body) > 16384)
        return send(413, {});
      active++;
      const traceId = randomUUID(),
        start = performance.now();
      try {
        await new Promise<void>((resolve) =>
          setImmediate(resolve),
        );
        const parsed = parseBody(c.req.body);
        if (isErr(parsed))
          return send(
            400,
            {
              jsonrpc: "2.0",
              id: null,
              error: {
                code: -32700,
                message: parsed.content,
              },
            },
            { "x-request-id": traceId },
          );
        const frame = parsed.content;
        const reply = dispatchHttp(
          c.req.headers,
          frame,
          tools,
          invoke,
          traceId,
          { name: "plgg-cms", version: "1" },
        );
        const params =
          record(frame) && record(frame.params)
            ? frame.params
            : {};
        const tool = tools.find(
          (t) => t.name === params.name,
        )?.name;
        console.log(
          JSON.stringify({
            traceId,
            tool: tool ?? "",
            ms: performance.now() - start,
            count: resultCount(reply.body),
            indexVersion: version,
            status: reply.status,
          }),
        );
        return send(reply.status, reply.body, {
          "x-request-id": traceId,
        });
      } catch {
        return send(500, {
          jsonrpc: "2.0",
          id: null,
          error: {
            code: -32603,
            message: "Internal error",
            data: { traceId },
          },
        });
      } finally {
        active--;
      }
    };
    return ok({
      ready,
      server: toFetch(
        pipe(
          web(),
          get("/health", async () =>
            send(ready ? 200 : 503, {
              ready,
              count,
            }),
          ),
          get("/mcp", async (c) =>
            denied(c)
              ? send(403, {})
              : send(405, {}, { allow: "POST" }),
          ),
          post("/mcp", handle),
        ),
      ),
      close,
    });
  } catch {
    return err(
      "Cannot open index. Node 24 with SQLite FTS5 is required.",
    );
  }
};
