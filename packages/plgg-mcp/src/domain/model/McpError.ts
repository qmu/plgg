import { some } from "plgg";
import { INVALID_PARAMS } from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type RpcWireError,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import { type ClientCapabilities } from "plgg-mcp/domain/model/Capabilities";
import {
  type ProtocolVersion,
  SUPPORTED_VERSIONS,
  MODERN_VERSION,
} from "plgg-mcp/domain/model/ProtocolVersion";

export const HEADER_MISMATCH = -32020;
export const MISSING_REQUIRED_CLIENT_CAPABILITY =
  -32021;
export const UNSUPPORTED_PROTOCOL_VERSION =
  -32022;
export const LEGACY_RESOURCE_NOT_FOUND = -32002;

export const headerMismatch = (
  header: string,
): RpcWireError =>
  wireError(
    HEADER_MISMATCH,
    `Header mismatch: ${header}`,
  );

export const missingRequiredClientCapability = (
  requiredCapabilities: ClientCapabilities,
): RpcWireError =>
  wireError(
    MISSING_REQUIRED_CLIENT_CAPABILITY,
    "Missing required client capability",
    some({ requiredCapabilities }),
  );

export const unsupportedProtocolVersion = (
  requested: string,
  supported: ReadonlyArray<ProtocolVersion> = SUPPORTED_VERSIONS,
): RpcWireError =>
  wireError(
    UNSUPPORTED_PROTOCOL_VERSION,
    "Unsupported protocol version",
    some({ supported, requested }),
  );

export const resourceNotFound = (
  version: ProtocolVersion,
  uri?: string,
): RpcWireError =>
  wireError(
    version === MODERN_VERSION ||
      uri?.startsWith("skill://")
      ? INVALID_PARAMS
      : LEGACY_RESOURCE_NOT_FOUND,
    "Resource not found",
  );

export const toolNotFound = (): RpcWireError =>
  wireError(INVALID_PARAMS, "Unknown tool");
