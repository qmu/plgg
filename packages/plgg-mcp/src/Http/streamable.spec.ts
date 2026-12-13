import { err, isErr } from "plgg";
import { test, check, toBe } from "plgg-test";
import { asJsonObject } from "plgg-mcp/domain/model/Json";
import { dispatchHttp } from "plgg-mcp/Http/streamable";
test("modern version and method validation precede dispatch; legacy initialization remains available", () => {
  const modern = "2026-07-28";
  const method = "server/discover";
  const headers = {
    "mcp-protocol-version": modern,
    "mcp-method": method,
  };
  const frame = {
    jsonrpc: "2.0",
    id: 42,
    method,
    params: {
      _meta: {
        "io.modelcontextprotocol/protocolVersion":
          modern,
      },
    },
  };
  const run = (
    h: Record<string, string>,
    f: unknown,
  ) =>
    dispatchHttp(
      h,
      f,
      [],
      () => err("Unavailable"),
      "trace",
    );
  const unavailable = run(
    {
      ...headers,
      "mcp-protocol-version": "future",
    },
    frame,
  );
  const missing = run(
    { ...headers, "mcp-method": "no-method" },
    { ...frame, method: "no-method" },
  );
  return check(
    run(headers, frame).status === 200 &&
      run(
        {
          ...headers,
          "mcp-method": "tools/list",
        },
        frame,
      ).status === 400 &&
      unavailable.status === 400 &&
      JSON.stringify(unavailable.body).includes(
        "-32020",
      ) &&
      missing.status === 404 &&
      JSON.stringify(missing.body).includes(
        "-32601",
      ) &&
      run(
        {},
        {
          ...frame,
          method: "initialize",
          params: {
            protocolVersion: "2025-11-25",
          },
        },
      ).status === 200,
    toBe(true),
  );
});

test("tool name metadata must match and invocation errors carry a trace ID", () => {
  const version = "2026-07-28",
    method = "tools/call",
    frame = {
      id: "a",
      jsonrpc: "2.0",
      method,
      params: {
        name: "read",
        _meta: {
          "io.modelcontextprotocol/protocolVersion":
            version,
        },
      },
    };
  const headers = {
    "mcp-method": method,
    "mcp-protocol-version": version,
  };
  const rejected = dispatchHttp(
    { ...headers, "mcp-name": "other" },
    frame,
    [{ name: "read" }],
    () => err("invalid"),
    "trace",
  );
  const internal = dispatchHttp(
    { ...headers, "mcp-name": "read" },
    frame,
    [{ name: "read" }],
    () => {
      JSON.parse("private database error");
      return err("invalid");
    },
    "trace",
  );
  return check(
    rejected.status === 400 &&
      internal.status === 500 &&
      JSON.stringify(internal.body).includes(
        "trace",
      ) &&
      !JSON.stringify(internal.body).includes(
        "private",
      ),
    toBe(true),
  );
});
test("initialize echoes supported June offers and proposes November only for unsupported headerless offers", () => {
  const run = (
    h: Record<string, string>,
    version: string,
  ) =>
    dispatchHttp(
      h,
      {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: version },
      },
      [],
      () => err("Unavailable"),
      "trace",
    );
  const versionOf = (
    reply: ReturnType<typeof run>,
  ) => {
    const body = asJsonObject(reply.body);
    const result = isErr(body)
      ? body
      : asJsonObject(body.content.result);
    return isErr(result)
      ? undefined
      : result.content.protocolVersion;
  };
  const headerless = run({}, "2025-06-18");
  const pinned = run(
    { "MCP-Protocol-Version": "2025-06-18" },
    "2025-06-18",
  );
  const unknown = run({}, "2024-11-05");
  const unknownPinned = run(
    { "Mcp-Protocol-Version": "2024-11-05" },
    "2024-11-05",
  );
  return check(
    headerless.status === 200 &&
      versionOf(headerless) === "2025-06-18" &&
      pinned.status === 200 &&
      versionOf(pinned) === "2025-06-18" &&
      unknown.status === 200 &&
      versionOf(unknown) === "2025-11-25" &&
      unknownPinned.status === 400 &&
      JSON.stringify(unknownPinned.body).includes(
        "-32022",
      ),
    toBe(true),
  );
});
