import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import { ok, some } from "plgg";
import { defineServer } from "plgg-mcp/domain/model/Server";
import { inMemoryLegacySessions } from "plgg-mcp/entrypoints/node";
import { toMcpFetch } from "plgg-mcp/entrypoints/web";

test("optional legacy sessions are subject to handshake phase, principal, version, and expiry", async () => {
  let now = 10;
  const fetch = toMcpFetch(
    defineServer({
      name: "server",
      version: "1",
    }),
    {
      legacySessions: inMemoryLegacySessions({
        now: () => now,
        ttlMs: 10,
        capacity: 1,
      }),
      authenticate: (request) =>
        ok(
          some(
            request.headers.get(
              "authorization",
            ) ?? "",
          ),
        ),
    },
  );
  const send = (
    method: string,
    params: object,
    headers: Readonly<
      Record<string, string>
    > = {},
  ) =>
    fetch(
      new Request("https://example.test/mcp", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "MCP-Protocol-Version": "2025-06-18",
          Authorization: "Bearer one",
          ...headers,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          ...(method.startsWith("notifications/")
            ? {}
            : { id: 1 }),
          method,
          params,
        }),
      }),
    );
  const initialize = () =>
    send("initialize", {
      protocolVersion: "2025-06-18",
    });
  const opened = await initialize();
  const id = opened.headers.get("Mcp-Session-Id");
  const session = { "Mcp-Session-Id": id ?? "" };
  const full = await initialize();
  const missing = await send("tools/list", {});
  const premature = await send(
    "tools/list",
    {},
    session,
  );
  const wrongOwner = await send(
    "tools/list",
    {},
    { ...session, Authorization: "Bearer two" },
  );
  const wrongVersion = await send(
    "tools/list",
    {},
    {
      ...session,
      "MCP-Protocol-Version": "2025-11-25",
    },
  );
  const initialized = await send(
    "notifications/initialized",
    {},
    session,
  );
  const ready = await send(
    "tools/list",
    {},
    session,
  );
  now = 20;
  const expired = await send(
    "tools/list",
    {},
    session,
  );
  const reopened = await initialize();
  return all([
    check(
      id !== null && id.length > 0,
      toBe(true),
    ),
    check(
      [
        opened.status,
        full.status,
        missing.status,
        premature.status,
        wrongOwner.status,
        wrongVersion.status,
        initialized.status,
        ready.status,
        expired.status,
        reopened.status,
      ],
      toEqual([
        200, 503, 400, 400, 404, 404, 202, 200,
        404, 200,
      ]),
    ),
    check(
      ready.headers.get("Mcp-Session-Id"),
      toBe(null),
    ),
  ]);
});
