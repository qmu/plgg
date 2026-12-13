import {
  type Option,
  type Result,
  err,
  getOr,
  isErr,
  isSome,
  match,
  none,
  ok,
  some,
} from "plgg";
import {
  INVALID_PARAMS,
  INVALID_REQUEST,
  type RpcId,
} from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type JsonObject,
  isJsonObject,
  own,
} from "plgg-mcp/domain/model/Json";
import {
  headerMismatch,
  unsupportedProtocolVersion,
} from "plgg-mcp/domain/model/McpError";
import {
  PROTOCOL_VERSION_META,
  CLIENT_CAPABILITIES_META,
  CLIENT_INFO_META,
  asImplementationInfo,
  asRequestMeta,
} from "plgg-mcp/domain/model/Meta";
import {
  type LegacyVersion,
  type ProtocolVersion,
  MODERN_VERSION,
  isProtocolVersion,
} from "plgg-mcp/domain/model/ProtocolVersion";
import {
  type RpcCall,
  type RpcFailure,
  type RpcNotification,
  type RpcSuccess,
  type RpcWireError,
  isRpcId,
  rpcCall$,
  rpcFailure$,
  rpcNotification$,
  rpcSuccess$,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  type RpcFrameError,
  parseFrame,
} from "plgg-mcp/domain/usecase/parseFrame";
import { asClientCapabilities } from "plgg-mcp/domain/model/Capabilities";

export type ServerMessage =
  | RpcCall
  | RpcNotification;
export type ParsedServerMessage = Result<
  ServerMessage,
  RpcFrameError
>;

const unexpectedResponse = (
  id: Option<RpcId>,
): ParsedServerMessage =>
  err({
    ...wireError(
      INVALID_REQUEST,
      "Expected a request or notification",
    ),
    id,
  });

export const toServerMessage = (
  frame: ReturnType<typeof parseFrame>,
): ParsedServerMessage =>
  isErr(frame)
    ? frame
    : match(frame.content)(
        [
          rpcCall$(),
          (call: RpcCall): ParsedServerMessage =>
            ok(call),
        ],
        [
          rpcNotification$(),
          (
            notice: RpcNotification,
          ): ParsedServerMessage => ok(notice),
        ],
        [
          rpcSuccess$(),
          ({
            content,
          }: RpcSuccess): ParsedServerMessage =>
            unexpectedResponse(some(content.id)),
        ],
        [
          rpcFailure$(),
          ({
            content,
          }: RpcFailure): ParsedServerMessage =>
            unexpectedResponse(content.id),
        ],
      );

export const readServerMessage = (
  frame: string,
): ParsedServerMessage =>
  toServerMessage(parseFrame(frame));

export const requestParams = ({
  content,
}: ServerMessage): JsonObject =>
  getOr<JsonObject>({})(content.params);

export const requestId = (
  message: ServerMessage,
): Option<RpcId> =>
  match(message)(
    [
      rpcCall$(),
      ({ content }): Option<RpcId> =>
        some(content.id),
    ],
    [
      rpcNotification$(),
      (): Option<RpcId> => none(),
    ],
  );

export const versionParams = (
  message: ServerMessage,
): Option<JsonObject> => {
  const params = requestParams(message);
  return own(params, "_meta") &&
    params._meta !== undefined &&
    isJsonObject(params._meta)
    ? some(params._meta)
    : none();
};

export const hasProtocolMeta = (
  message: ServerMessage,
): boolean => {
  const meta = versionParams(message);
  return (
    isSome(meta) &&
    [
      PROTOCOL_VERSION_META,
      CLIENT_CAPABILITIES_META,
      CLIENT_INFO_META,
    ].some((key) => own(meta.content, key))
  );
};

export const invalidParams = (
  message: string,
): RpcWireError =>
  wireError(INVALID_PARAMS, message);

export const DEFAULT_LEGACY_VERSION: LegacyVersion =
  "2025-11-25";

export const initializeVersion = (
  message: ServerMessage,
  header: Option<string> = none(),
): Result<LegacyVersion, RpcWireError> => {
  const params = requestParams(message);
  const offered = params.protocolVersion;
  return isSome(header) &&
    !isProtocolVersion(header.content)
    ? err(
        unsupportedProtocolVersion(
          header.content,
        ),
      )
    : typeof offered !== "string" ||
        offered === ""
      ? err(
          invalidParams(
            "initialize requires a protocolVersion",
          ),
        )
      : isSome(header) &&
          offered !== header.content
        ? err(
            headerMismatch(
              "MCP-Protocol-Version",
            ),
          )
        : hasProtocolMeta(message)
          ? err(
              invalidParams(
                "initialize uses the legacy lifecycle",
              ),
            )
          : (own(params, "capabilities") &&
                isErr(
                  asClientCapabilities(
                    params.capabilities,
                  ),
                )) ||
              (own(params, "clientInfo") &&
                isErr(
                  asImplementationInfo(
                    params.clientInfo,
                  ),
                ))
            ? err(
                invalidParams(
                  "Invalid initialize capabilities or client information",
                ),
              )
            : isSome(header) &&
                header.content === MODERN_VERSION
              ? err(
                  headerMismatch(
                    "MCP-Protocol-Version",
                  ),
                )
              : ok(
                  isProtocolVersion(offered) &&
                    offered !== MODERN_VERSION
                    ? offered
                    : DEFAULT_LEGACY_VERSION,
                );
};

export const stdioVersion = (
  legacy: LegacyVersion,
  message: ServerMessage,
): Result<ProtocolVersion, RpcWireError> => {
  const meta = versionParams(message);
  return message.content.method === "initialize"
    ? initializeVersion(message)
    : hasProtocolMeta(message) ||
        message.content.method ===
          "server/discover"
      ? !isSome(meta) ||
        typeof meta.content[
          PROTOCOL_VERSION_META
        ] !== "string"
        ? err(
            invalidParams(
              "Missing or invalid protocol version metadata",
            ),
          )
        : meta.content[PROTOCOL_VERSION_META] !==
            MODERN_VERSION
          ? err(
              unsupportedProtocolVersion(
                meta.content[
                  PROTOCOL_VERSION_META
                ],
              ),
            )
          : ok(MODERN_VERSION)
      : ok(legacy);
};

export const modernMeta = (
  message: RpcCall,
  compat: boolean,
) => {
  const meta = versionParams(message);
  return asRequestMeta(
    compat && isSome(meta)
      ? {
          [CLIENT_CAPABILITIES_META]: {},
          ...meta.content,
        }
      : getOr<JsonObject>({})(meta),
  );
};

export const cancellationId = ({
  content,
}: RpcNotification): Option<RpcId> => {
  const params = getOr<JsonObject>({})(
    content.params,
  );
  return content.method ===
    "notifications/cancelled" &&
    isRpcId(params.requestId)
    ? some(params.requestId)
    : none();
};

export const initializedNotice = (
  message: RpcNotification,
): boolean =>
  message.content.method ===
    "notifications/initialized" &&
  !hasProtocolMeta(message) &&
  Object.keys(requestParams(message)).length ===
    0;
