import {
  type Result,
  isOk,
  matchResult,
} from "plgg";
import { PROTOCOL_VERSION } from "plgg-mcp/Mcp/usecase/dispatchMcp";
import { decodeHeaderSentinel } from "plgg-mcp/domain/usecase/base64Sentinel";
const modern = PROTOCOL_VERSION;
const legacy = "2025-11-25";
const supported = [modern, legacy];
const object = (
  v: unknown,
): v is Record<string, unknown> =>
  v !== null &&
  typeof v === "object" &&
  !Array.isArray(v);

const nameMatches = (
  value: string,
  expected: string,
): boolean => {
  const decoded = decodeHeaderSentinel(value);
  return (
    isOk(decoded) && decoded.content === expected
  );
};

export function dispatchHttp(
  headers: Readonly<Record<string, string>>,
  frame: unknown,
  tools: readonly { name: string }[],
  invoke: (
    name: string,
    args: unknown,
  ) => Result<unknown, string>,
  traceId: string,
  serverInfo = { name: "plgg-mcp", version: "1" },
): { status: number; body?: unknown } {
  // JSON-RPC represents an unidentifiable request with a wire null.
  const id =
    object(frame) &&
    (typeof frame.id === "string" ||
      (typeof frame.id === "number" &&
        Number.isSafeInteger(frame.id)))
      ? frame.id
      : null;
  const failure = (
    status: number,
    code: number,
    message: string,
    data = {},
  ) => ({
    status,
    body: {
      jsonrpc: "2.0",
      id,
      error: { code, message, data },
    },
  });
  const success = (
    result: Record<string, unknown>,
  ) => ({
    status: 200,
    body: {
      jsonrpc: "2.0",
      id,
      result:
        version === modern
          ? {
              ...result,
              resultType: "complete",
              _meta: {
                "io.modelcontextprotocol/serverInfo":
                  info.serverInfo,
              },
            }
          : result,
    },
  });
  if (
    !object(frame) ||
    frame.jsonrpc !== "2.0" ||
    typeof frame.method !== "string" ||
    ("id" in frame &&
      typeof id !== "string" &&
      !Number.isSafeInteger(id))
  )
    return failure(
      400,
      -32600,
      "Invalid request",
    );
  const { method, params = {} } = frame;
  if (!object(params))
    return failure(
      400,
      -32602,
      "Invalid parameters",
    );
  const version =
    headers["mcp-protocol-version"] ??
    (method === "initialize"
      ? params.protocolVersion
      : "");
  if (!version)
    return failure(
      400,
      -32020,
      "Missing protocol header",
    );
  // Version negotiation: a header-less initialize offering a version this
  // server does not speak is answered with the initialize-era version it does
  // speak, so the client can accept it or disconnect, instead of failing the
  // handshake.
  if (
    method === "initialize" &&
    headers["mcp-protocol-version"] ===
      undefined &&
    typeof params.protocolVersion === "string" &&
    !supported.includes(params.protocolVersion) &&
    "id" in frame
  )
    return success({
      serverInfo,
      capabilities: { tools: {} },
      protocolVersion: legacy,
    });
  if (
    typeof version !== "string" ||
    !supported.includes(version)
  )
    return failure(
      400,
      -32022,
      "Unsupported protocol version",
      { supported, requested: version },
    );
  const name = headers["mcp-name"];
  const expectedName =
    method === "resources/read"
      ? params.uri
      : ["tools/call", "prompts/get"].includes(
            method,
          )
        ? params.name
        : "";
  if (
    (version === legacy &&
      object(params._meta) &&
      Object.prototype.hasOwnProperty.call(
        params._meta,
        "io.modelcontextprotocol/protocolVersion",
      ) &&
      params._meta[
        "io.modelcontextprotocol/protocolVersion"
      ] !== version) ||
    (method === "initialize" &&
      version === legacy &&
      params.protocolVersion !== version) ||
    (version === modern &&
      (!object(params._meta) ||
        params._meta[
          "io.modelcontextprotocol/protocolVersion"
        ] !== version ||
        headers["mcp-method"] !== method ||
        ([
          "resources/read",
          "tools/call",
          "prompts/get",
        ].includes(method)
          ? typeof expectedName !== "string" ||
            !expectedName ||
            typeof name !== "string" ||
            !nameMatches(name, expectedName)
          : "mcp-name" in headers)))
  )
    return failure(
      400,
      -32020,
      "Header mismatch",
    );
  const info = {
    serverInfo,
    capabilities: { tools: {} },
  };
  if (!("id" in frame))
    return method.startsWith("notifications/")
      ? { status: 202 }
      : failure(
          400,
          -32600,
          "Request ID required",
        );
  if (
    method === "initialize" &&
    version === legacy &&
    params.protocolVersion === legacy
  )
    return success({
      ...info,
      protocolVersion: legacy,
    });
  if (
    method === "server/discover" &&
    version === modern
  )
    return success({
      capabilities: info.capabilities,
      supportedVersions: supported,
      ttlMs: 0,
      cacheScope: "public",
    });
  if (method === "tools/list")
    return success({ tools });
  if (method !== "tools/call")
    return failure(
      404,
      -32601,
      "Method not found",
    );
  if (
    typeof params.name !== "string" ||
    !tools.some(
      (tool) => tool.name === params.name,
    )
  )
    return failure(400, -32602, "Unknown tool");
  try {
    const value = invoke(
      params.name,
      Object.prototype.hasOwnProperty.call(
        params,
        "arguments",
      )
        ? params.arguments
        : {},
    );
    return matchResult<
      unknown,
      string,
      | ReturnType<typeof success>
      | ReturnType<typeof failure>
    >(
      (message) => failure(400, -32602, message),
      (data) =>
        success({
          content: [
            {
              type: "text",
              text: JSON.stringify(data),
            },
          ],
          structuredContent: data,
          isError: false,
        }),
    )(value);
  } catch {
    return failure(
      500,
      -32603,
      "Internal error",
      { traceId },
    );
  }
}
