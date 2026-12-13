import {
  type Box,
  type InvalidError,
  type Result,
  box,
  err,
  ok,
  pattern,
} from "plgg";
import { invalidWire } from "plgg-mcp/domain/model/Json";

export type ModernVersion = "2026-07-28";
export type LegacyVersion =
  "2025-11-25" | "2025-06-18";
export type ProtocolVersion =
  ModernVersion | LegacyVersion;

export const MODERN_VERSION: ModernVersion =
  "2026-07-28";
export const SUPPORTED_VERSIONS: ReadonlyArray<ProtocolVersion> =
  [MODERN_VERSION, "2025-11-25", "2025-06-18"];

export const isProtocolVersion = (
  value: unknown,
): value is ProtocolVersion =>
  SUPPORTED_VERSIONS.some(
    (version) => value === version,
  );

export const asProtocolVersion = (
  value: unknown,
): Result<ProtocolVersion, InvalidError> =>
  isProtocolVersion(value)
    ? ok(value)
    : err(
        invalidWire(
          "Unsupported MCP protocol version",
        ),
      );

export type ProtocolEra =
  | Box<"ModernEra", ModernVersion>
  | Box<"LegacyEra", LegacyVersion>;

export const protocolEra = (
  version: ProtocolVersion,
): ProtocolEra =>
  version === MODERN_VERSION
    ? box("ModernEra")(version)
    : box("LegacyEra")(version);

export const modernEra$ = () =>
  pattern("ModernEra")();
export const legacyEra$ = () =>
  pattern("LegacyEra")();

export type RpcWireEra = "modern" | "legacy";

export const rpcWireEra = (
  version: ProtocolVersion,
): RpcWireEra =>
  version === MODERN_VERSION
    ? "modern"
    : "legacy";
