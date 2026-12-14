import { type PublicBundle } from "plgg-cms/public/dataBundle";
import {
  dataIndex,
  dataTools,
} from "plgg-cms/public/dataTools";
import {
  isErr,
  ok,
  err,
  type Result,
} from "plgg";
import {
  type BundledSkill,
  dispatchHttp,
} from "plgg-mcp";
import { tools } from "plgg-cms/content/Schema/publicTools";
import {
  memoryIndex,
  type PublicRow,
} from "plgg-cms/content/Query/usecase/memoryIndex";

export type { PublicRow };

/**
 * What a site's Worker gives the edge MCP: the rows its
 * build wrote, the origins a browser may call from, and
 * the name the server introduces itself by — `name` the
 * programmatic id, `title` the optional human display
 * name (MCP `Implementation.title`).
 */
export type EdgeMcpConfig = Readonly<{
  rows: ReadonlyArray<PublicRow>;
  bundle?: PublicBundle;
  skills?: ReadonlyArray<BundledSkill>;
  origins: ReadonlyArray<string>;
  name: string;
  title?: string;
}>;

/**
 * The identity `initialize` reports: the title only when
 * it has something to show, so a blank one is omitted
 * rather than sent as an empty display name.
 */
const serverInfoOf = (
  config: EdgeMcpConfig,
): Readonly<{
  name: string;
  version: string;
  title?: string;
}> => {
  const title = config.title?.trim() ?? "";
  return title === ""
    ? { name: config.name, version: "1" }
    : { name: config.name, version: "1", title };
};

const send = (
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response =>
  new Response(
    status === 202 || body === undefined
      ? null
      : JSON.stringify(body),
    {
      status,
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
        ...headers,
      },
    },
  );

const parse = (
  text: string,
): Result<unknown, string> => {
  try {
    const frame: unknown = JSON.parse(text);
    return ok(frame);
  } catch {
    return err("Parse error");
  }
};

/**
 * The public, anonymous, read-only MCP as a Fetch
 * handler, for a static site's Worker to answer `/mcp`
 * with. The same admission rules as the Node server —
 * origin, content type, accept, a 16 KiB body — and the
 * site tools, over rows bundled with the Worker.
 */
export const edgeMcp = (
  config: EdgeMcpConfig,
) => {
  const invoke = config.bundle
    ? dataIndex(config.bundle)
    : memoryIndex(config.rows);
  return async (
    request: Request,
  ): Promise<Response> => {
    const origin = request.headers.get("origin");
    if (
      origin !== null &&
      (origin === "null" ||
        !config.origins.includes(origin))
    )
      return send(403, {});
    if (request.method === "GET")
      return send(405, {}, { allow: "POST" });
    if (request.method !== "POST")
      return send(405, {}, { allow: "POST" });
    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        ?.trim() !== "application/json"
    )
      return send(415, {});
    const accept = request.headers.get("accept");
    if (
      accept !== null &&
      !/(application\/json|\*\/\*)/.test(accept)
    )
      return send(406, {});
    const text = await request.text();
    if (
      new TextEncoder().encode(text).length >
      16384
    )
      return send(413, {});
    const traceId = crypto.randomUUID();
    const parsed = parse(text);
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
    const headers: Record<string, string> = {};
    request.headers.forEach((value, key) => {
      headers[key] = value;
    });
    const reply = dispatchHttp(
      headers,
      parsed.content,
      config.bundle ? dataTools : tools,
      invoke,
      traceId,
      serverInfoOf(config),
      {
        skills: config.skills ?? [],
        cache: {
          ttlMs: 300_000,
          cacheScope: "public",
        },
      },
    );
    return send(reply.status, reply.body, {
      "x-request-id": traceId,
    });
  };
};
