import {
  type Defect,
  isSoftStr,
  matchResult,
  asRawObj,
  fromNullable,
  isNone,
} from "plgg";
import {
  type RpcRequest,
  type RpcResponse,
  rpcOk,
  rpcErr,
  rpcError,
  METHOD_NOT_FOUND,
  INVALID_PARAMS,
  INTERNAL_ERROR,
} from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type Tool,
  type ToolRegistry,
  type ServerInfo,
  type ResourceRegistry,
} from "plgg-mcp/Mcp/model/Tool";

/** The MCP protocol revision this server speaks. */
export const PROTOCOL_VERSION = "2026-07-28";

const toSchema = (t: Tool) => ({
  name: t.name,
  description: t.description,
  inputSchema: t.inputSchema,
  ...(t.meta === undefined ? {} : { _meta: t.meta }),
});

/** JSON-RPC error code for an unknown resource (MCP). */
export const RESOURCE_NOT_FOUND = -32002;

const capabilitiesOf = (
  resources: ResourceRegistry,
) =>
  resources.length === 0
    ? { tools: {} }
    : { tools: {}, resources: {} };

const readResource = (
  resources: ResourceRegistry,
  req: RpcRequest,
): Promise<RpcResponse> =>
  matchResult<
    Record<string, unknown>,
    { content: { message: string } },
    Promise<RpcResponse>
  >(
    () =>
      Promise.resolve(
        rpcErr(
          req.id,
          rpcError(
            INVALID_PARAMS,
            "resources/read params must be an object",
          ),
        ),
      ),
    (obj: Record<string, unknown>) => {
      const uri = obj["uri"];
      const found = fromNullable(
        resources.find((r) => r.uri === uri),
      );
      return isNone(found)
        ? Promise.resolve(
            rpcErr(
              req.id,
              rpcError(
                RESOURCE_NOT_FOUND,
                "Resource not found",
              ),
            ),
          )
        : found.content.read().then(
            matchResult<
              string,
              Defect,
              RpcResponse
            >(
              (_e: Defect) =>
                rpcErr(
                  req.id,
                  rpcError(
                    INTERNAL_ERROR,
                    "Internal error",
                  ),
                ),
              (text: string) =>
                rpcOk(req.id, {
                  contents: [
                    {
                      uri: found.content.uri,
                      mimeType:
                        found.content.mimeType,
                      text,
                    },
                  ],
                }),
            ),
          );
    },
  )(asRawObj(req.params));

/** Route `tools/call`: decode `{name, arguments}`, find the tool, run it. */
const callTool = (
  tools: ToolRegistry,
  req: RpcRequest,
): Promise<RpcResponse> =>
  matchResult<
    Record<string, unknown>,
    { content: { message: string } },
    Promise<RpcResponse>
  >(
    () =>
      Promise.resolve(
        rpcErr(
          req.id,
          rpcError(
            INVALID_PARAMS,
            "tools/call params must be an object",
          ),
        ),
      ),
    (obj: Record<string, unknown>) => {
      const name = obj["name"];
      if (!isSoftStr(name)) {
        return Promise.resolve(
          rpcErr(
            req.id,
            rpcError(
              INVALID_PARAMS,
              "tools/call requires a string name",
            ),
          ),
        );
      }
      const tool = fromNullable(
        tools.find((t) => t.name === name),
      );
      return isNone(tool)
        ? Promise.resolve(
            rpcErr(
              req.id,
              rpcError(
                METHOD_NOT_FOUND,
                `no such tool: ${name}`,
              ),
            ),
          )
        : tool.content
            .call(obj["arguments"])
            .then(
              matchResult<
                import("plgg-mcp/Mcp/model/Tool").ToolResult,
                Defect,
                RpcResponse
              >(
                (_e: Defect) =>
                  rpcErr(
                    req.id,
                    rpcError(
                      INTERNAL_ERROR,
                      "Internal error",
                    ),
                  ),
                (result) => rpcOk(req.id, result),
              ),
            );
    },
  )(asRawObj(req.params));

/**
 * The MCP method dispatcher over a {@link ToolRegistry}. Every
 * method folds to an {@link RpcResponse} — protocol errors live
 * IN the response (JSON-RPC error object), never the promise's
 * rejection, so the transport just serializes whatever comes
 * back:
 *
 * - `initialize` → protocol version + `tools` capability +
 *   {@link ServerInfo};
 * - `tools/list` → each tool's name/description/inputSchema;
 * - `tools/call` → decode + find + run the tool (a tool's own
 *   `isError` result still rides a success response, per MCP);
 * - anything else → `-32601` method-not-found.
 *
 * Never throws.
 */
export const dispatchMcp =
  (
    tools: ToolRegistry,
    serverInfo: ServerInfo,
    resources: ResourceRegistry = [],
  ) =>
  (req: RpcRequest): Promise<RpcResponse> =>
    req.method === "initialize"
      ? Promise.resolve(
          rpcOk(req.id, {
            protocolVersion: "2025-11-25",
            capabilities: capabilitiesOf(resources),
            serverInfo,
          }),
        )
      : req.method === "resources/list" &&
          resources.length > 0
        ? Promise.resolve(
            rpcOk(req.id, {
              resources: resources.map((r) => ({
                uri: r.uri,
                name: r.name,
                mimeType: r.mimeType,
                ...(r.description === undefined
                  ? {}
                  : { description: r.description }),
              })),
            }),
          )
      : req.method === "resources/read" &&
          resources.length > 0
        ? readResource(resources, req)
      : req.method === "server/discover"
        ? Promise.resolve(
            rpcOk(req.id, {
              supportedVersions: [
                PROTOCOL_VERSION,
                "2025-11-25",
              ],
              capabilities: capabilitiesOf(resources),
              _meta: {
                "io.modelcontextprotocol/serverInfo":
                  serverInfo,
              },
              resultType: "complete",
              ttlMs: 0,
              cacheScope: "public",
            }),
          )
        : req.method === "tools/list"
          ? Promise.resolve(
              rpcOk(req.id, {
                tools: tools.map(toSchema),
              }),
            )
          : req.method === "tools/call"
            ? callTool(tools, req)
            : Promise.resolve(
                rpcErr(
                  req.id,
                  rpcError(
                    METHOD_NOT_FOUND,
                    `method not found: ${req.method}`,
                  ),
                ),
              );
