import { PassThrough } from "node:stream";
import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import { isErr, ok } from "plgg";
import {
  defineServer,
  defineTool,
  withTool,
} from "plgg-mcp/domain/model/Server";
import { parseFrame } from "plgg-mcp/domain/usecase/parseFrame";
import { asJsonObject } from "plgg-mcp/domain/model/Json";
import { serveStdio } from "plgg-mcp/entrypoints/node";
import {
  CLIENT_CAPABILITIES_META,
  PROTOCOL_VERSION_META,
} from "plgg-mcp/domain/model/Meta";

test("stdio negotiates June, multiplexes modern requests, and cancels by the exact in-flight ID", async () => {
  const input = new PassThrough();
  const output = new PassThrough();
  const results: unknown[] = [];
  const canceled: string[] = [];
  const started: string[] = [];

  const tool = defineTool({
    descriptor: {
      name: "slow",
      inputSchema: { type: "object" },
    },
    decode: asJsonObject,
    run: (args, context) =>
      new Promise((resolve) => {
        const key = String(args.key);
        started.push(key);
        context.signal.addEventListener(
          "abort",
          () => {
            canceled.push(key);
            resolve(ok({ content: [] }));
          },
          { once: true },
        );
      }),
  });
  if (isErr(tool))
    return check(isErr(tool), toBe(false));
  const send = (message: object) =>
    input.write(
      JSON.stringify({
        jsonrpc: "2.0",
        ...message,
      }) + "\n",
    );
  const timeout = setTimeout(
    () => input.end(),
    1000,
  );
  output.setEncoding("utf8");
  output.on("data", (line: string) => {
    const parsed = parseFrame(
      line.trim(),
      "either",
    );
    if (isErr(parsed)) return;
    const reply = parsed.content;
    if (
      reply.__tag === "RpcSuccess" ||
      reply.__tag === "RpcFailure"
    )
      results.push(reply.content);
    if (
      reply.__tag === "RpcSuccess" &&
      reply.content.id === "modern"
    ) {
      send({
        method: "notifications/cancelled",
        params: { requestId: 3 },
      });
      send({ method: "ping", id: 5 });
    }
    if (
      reply.__tag === "RpcSuccess" &&
      reply.content.id === 5
    )
      input.end();
  });
  const serving = serveStdio(
    withTool(tool.content)(
      defineServer({
        name: "stdio",
        version: "1",
      }),
    ),
    { input, output, maxLineBytes: 512 },
  );
  input.write(" ".repeat(513) + "\n");
  send({ id: 1, method: "tools/list" });
  const init =
    JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        clientInfo: {
          name: "日本語",
          version: "1",
        },
      },
    }) + "\r\n";
  const bytes = new TextEncoder().encode(init);
  const firstJapaneseByte = bytes.findIndex(
    (byte) => byte > 127,
  );
  input.write(
    bytes.subarray(0, firstJapaneseByte + 1),
  );
  input.write(
    bytes.subarray(firstJapaneseByte + 1),
  );
  send({ method: "notifications/initialized" });
  send({
    id: 3,
    method: "tools/call",
    params: {
      name: "slow",
      arguments: { key: "slow" },
    },
  });
  send({
    id: 3,
    method: "tools/call",
    params: {
      name: "slow",
      arguments: { key: "duplicate" },
    },
  });
  send({
    method: "tools/call",
    params: {
      name: "slow",
      arguments: { key: "notice" },
    },
  });
  send({
    id: "modern",
    method: "tools/list",
    params: {
      _meta: {
        [PROTOCOL_VERSION_META]: "2026-07-28",
        [CLIENT_CAPABILITIES_META]: {},
      },
    },
  });
  await serving;
  clearTimeout(timeout);

  const wire = JSON.stringify(results);
  return all([
    check(results.length, toBe(6)),
    check(
      wire.includes('"code":-32700'),
      toBe(true),
    ),
    check(
      wire.includes('"code":-32002'),
      toBe(true),
    ),
    check(
      wire.includes(
        '"protocolVersion":"2025-06-18"',
      ),
      toBe(true),
    ),
    check(
      wire.includes('"code":-32600'),
      toBe(true),
    ),
    check(
      wire.includes('"resultType":"complete"'),
      toBe(true),
    ),
    check(wire.includes('"id":3'), toBe(false)),
    check(started, toEqual(["slow"])),
    check(canceled, toEqual(["slow"])),
  ]);
});
