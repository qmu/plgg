import { type BundledSkill } from "plgg-mcp/domain/model/Skill";
import {
  isErr,
  isSome,
  match,
  none,
  some,
} from "plgg";
import {
  type RpcRequest,
  type RpcResponse,
  INVALID_REQUEST,
  rpcErr,
  rpcOk,
} from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type ResourceRegistry,
  type ServerInfo,
  type ToolRegistry,
} from "plgg-mcp/Mcp/model/Tool";
import {
  type McpServer,
  defineServer,
  withSkills,
  registerLegacyResource,
  registerLegacyTool,
} from "plgg-mcp/domain/model/Server";
import {
  CLIENT_CAPABILITIES_META,
  PROTOCOL_VERSION_META,
} from "plgg-mcp/domain/model/Meta";
import { MODERN_VERSION } from "plgg-mcp/domain/model/ProtocolVersion";
import { LEGACY_RESOURCE_NOT_FOUND } from "plgg-mcp/domain/model/McpError";
import {
  rpcCall,
  rpcFailure$,
  rpcSuccess$,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  asJsonObject,
  own,
} from "plgg-mcp/domain/model/Json";
import {
  DEFAULT_LEGACY_VERSION,
  invalidParams,
  stdioVersion,
} from "plgg-mcp/domain/usecase/serverRequest";
import {
  executeAsync,
  planRequest,
} from "plgg-mcp/domain/usecase/serverDispatch";

export const PROTOCOL_VERSION = MODERN_VERSION;
export const RESOURCE_NOT_FOUND =
  LEGACY_RESOURCE_NOT_FOUND;

export const legacyServer = (
  tools: ToolRegistry,
  info: ServerInfo,
  resources: ResourceRegistry,
): McpServer => ({
  ...defineServer(info),
  tools: tools.map(registerLegacyTool),
  resources: resources.map(
    registerLegacyResource,
  ),
});

/** The original transport-independent dispatch signature. */
export const dispatchMcp = (
  tools: ToolRegistry,
  serverInfo: ServerInfo,
  resources: ResourceRegistry = [],
  skills?: ReadonlyArray<BundledSkill>,
) => {
  const base = legacyServer(
    tools,
    serverInfo,
    resources,
  );
  const server =
    skills === undefined
      ? base
      : withSkills(skills)(base);
  return async (
    req: RpcRequest,
  ): Promise<RpcResponse> => {
    if (!isSome(req.id))
      return rpcErr(
        req.id,
        wireError(
          INVALID_REQUEST,
          "Request ID required",
        ),
      );
    const params = asJsonObject(
      req.params === undefined ? {} : req.params,
    );
    if (isErr(params))
      return rpcErr(
        req.id,
        invalidParams(
          "Params must be a JSON object",
        ),
      );
    const body = params.content;
    const call = rpcCall(
      req.id.content,
      req.method,
      some(
        req.method === "initialize" &&
          !own(body, "protocolVersion")
          ? {
              ...body,
              protocolVersion:
                DEFAULT_LEGACY_VERSION,
            }
          : req.method === "server/discover" &&
              !own(body, "_meta")
            ? {
                ...body,
                _meta: {
                  [PROTOCOL_VERSION_META]:
                    MODERN_VERSION,
                  [CLIENT_CAPABILITIES_META]: {},
                },
              }
            : body,
      ),
    );
    const version = stdioVersion(
      DEFAULT_LEGACY_VERSION,
      call,
    );
    if (isErr(version))
      return rpcErr(req.id, version.content);
    const options = {
      compat: true,
      legacyUnknownTool: true,
      principal: none(),
      signal: new AbortController().signal,
    };
    const reply = await executeAsync(
      server,
      version.content,
      call,
      planRequest(
        server,
        version.content,
        call,
        options,
      ),
    );
    return match(reply)(
      [
        rpcFailure$(),
        ({ content }): RpcResponse =>
          rpcErr(content.id, content.error),
      ],
      [
        rpcSuccess$(),
        ({ content }): RpcResponse =>
          rpcOk(some(content.id), content.result),
      ],
    );
  };
};
