import { err } from "plgg";
import { test, check, toBe } from "plgg-test";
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
        "supported",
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
test("an initialize offering an unsupported version negotiates down instead of failing", () => {
  const run = (h: Record<string, string>, version: string) =>
    dispatchHttp(
      h,
      { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: version } },
      [],
      () => err("Unavailable"),
      "trace",
    );
  const older = run({}, "2025-06-18");
  const pinned = run({ "mcp-protocol-version": "2025-06-18" }, "2025-06-18");
  const body = older.body as { result?: { protocolVersion?: string } };
  return check(
    older.status === 200 &&
      body.result?.protocolVersion === "2025-11-25" &&
      pinned.status === 400,
    toBe(true),
  );
});
