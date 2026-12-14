import {
  type Option,
  type Result,
  err,
  isErr,
  isSome,
  none,
  ok,
  some,
} from "plgg";
import {
  type RpcId,
  INTERNAL_ERROR,
  METHOD_NOT_FOUND,
} from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type ProtocolVersion,
  MODERN_VERSION,
  isProtocolVersion,
} from "plgg-mcp/domain/model/ProtocolVersion";
import { PROTOCOL_VERSION_META } from "plgg-mcp/domain/model/Meta";
import {
  headerMismatch,
  unsupportedProtocolVersion,
} from "plgg-mcp/domain/model/McpError";
import {
  type RpcFailure,
  type RpcWireError,
  rpcFailure,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  type ParsedServerMessage,
  type ServerMessage,
  hasProtocolMeta,
  initializeVersion,
  invalidParams,
  modernMeta,
  requestId,
  versionParams,
} from "plgg-mcp/domain/usecase/serverRequest";
import { verifyHeaderMirror } from "plgg-mcp/domain/usecase/headerMirror";

export type HttpMessage = Readonly<{
  version: ProtocolVersion;
  message: ServerMessage;
}>;

export type HttpFailure = Readonly<{
  status: number;
  version: ProtocolVersion;
  reply: RpcFailure;
}>;

const headerValues = (
  headers: ReadonlyArray<
    readonly [string, string]
  >,
  key: string,
): ReadonlyArray<string> =>
  headers
    .filter(
      ([name]) => name.toLowerCase() === key,
    )
    .map(([, value]) => value);

const httpFailure = (
  version: ProtocolVersion,
  id: Option<RpcId>,
  error: RpcWireError,
  status = httpStatus(error.code),
): HttpFailure => ({
  version,
  reply: rpcFailure(id, error),
  status,
});

export const httpStatus = (
  code: number,
): number =>
  code === METHOD_NOT_FOUND
    ? 404
    : code === INTERNAL_ERROR
      ? 500
      : 400;

const fallbackVersion = (
  header: Option<string>,
): ProtocolVersion =>
  isSome(header) &&
  isProtocolVersion(header.content) &&
  header.content !== MODERN_VERSION
    ? header.content
    : MODERN_VERSION;

const selectHttpVersion = (
  message: ServerMessage,
  header: Option<string>,
  hasModernHeaders: boolean,
  compat: boolean,
): Result<ProtocolVersion, RpcWireError> => {
  if (message.content.method === "initialize")
    return hasModernHeaders
      ? err(headerMismatch("Mcp-Method"))
      : initializeVersion(message, header);

  const meta = versionParams(message);
  const modern =
    (isSome(header) &&
      header.content === MODERN_VERSION) ||
    hasModernHeaders ||
    message.content.method ===
      "server/discover" ||
    hasProtocolMeta(message);
  if (!modern)
    return !isSome(header)
      ? err(
          headerMismatch("MCP-Protocol-Version"),
        )
      : isProtocolVersion(header.content)
        ? ok(header.content)
        : err(
            unsupportedProtocolVersion(
              header.content,
            ),
          );

  const version = isSome(meta)
    ? meta.content[PROTOCOL_VERSION_META]
    : "";
  if (
    typeof version !== "string" ||
    version === ""
  )
    return err(
      invalidParams(
        "Missing or invalid protocol version metadata",
      ),
    );
  if (
    message.__tag === "RpcCall" &&
    isErr(modernMeta(message, compat))
  )
    return err(
      invalidParams(
        "Missing or invalid request metadata",
      ),
    );
  if (
    !isSome(header) ||
    header.content !== version
  )
    return err(
      headerMismatch("MCP-Protocol-Version"),
    );
  return version === MODERN_VERSION
    ? ok(MODERN_VERSION)
    : isProtocolVersion(version)
      ? err(
          headerMismatch("MCP-Protocol-Version"),
        )
      : err(unsupportedProtocolVersion(version));
};

export const prepareHttpMessage = (
  headers: ReadonlyArray<
    readonly [string, string]
  >,
  decoded: ParsedServerMessage,
  compat = false,
): Result<HttpMessage, HttpFailure> => {
  const versions = headerValues(
    headers,
    "mcp-protocol-version",
  );
  const first = versions[0];
  const header =
    first === undefined ? none() : some(first);
  const fallback = fallbackVersion(header);
  if (isErr(decoded))
    return err(
      httpFailure(
        fallback,
        decoded.content.id,
        decoded.content,
      ),
    );
  const message = decoded.content;
  const id = requestId(message);
  const hasModernHeaders = headers.some(
    ([name]) =>
      ["mcp-method", "mcp-name"].includes(
        name.toLowerCase(),
      ) ||
      name.toLowerCase().startsWith("mcp-param-"),
  );
  const version =
    versions.length > 1
      ? err(
          headerMismatch("MCP-Protocol-Version"),
        )
      : selectHttpVersion(
          message,
          header,
          hasModernHeaders,
          compat,
        );
  if (isErr(version))
    return err(
      httpFailure(fallback, id, version.content),
    );
  if (message.__tag === "RpcNotification")
    return ok({
      version: version.content,
      message,
    });

  const mirrors = verifyHeaderMirror(
    headers,
    message,
    version.content === MODERN_VERSION
      ? { era: "modern" }
      : {
          era: "legacy",
          version: version.content,
        },
  );
  return isErr(mirrors)
    ? err(
        httpFailure(
          version.content,
          id,
          mirrors.content,
        ),
      )
    : ok({ version: version.content, message });
};
