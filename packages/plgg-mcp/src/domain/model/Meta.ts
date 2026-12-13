import {
  type InvalidError,
  type Option,
  type Result,
  asSoftStr,
  cast,
  chainResult,
  err,
  forProp,
  ok,
  pipe,
} from "plgg";
import {
  type JsonObject,
  asJsonObject,
  invalidWire,
  optionalJsonField,
  own,
} from "plgg-mcp/domain/model/Json";
import {
  type ClientCapabilities,
  asClientCapabilities,
} from "plgg-mcp/domain/model/Capabilities";

export const PROTOCOL_VERSION_META =
  "io.modelcontextprotocol/protocolVersion";
export const CLIENT_CAPABILITIES_META =
  "io.modelcontextprotocol/clientCapabilities";
export const CLIENT_INFO_META =
  "io.modelcontextprotocol/clientInfo";
export const SERVER_INFO_META =
  "io.modelcontextprotocol/serverInfo";
export const PROGRESS_TOKEN_META =
  "progressToken";
export const LOG_LEVEL_META =
  "io.modelcontextprotocol/logLevel";
export const SUBSCRIPTION_ID_META =
  "io.modelcontextprotocol/subscriptionId";

export const TRACEPARENT_META = "traceparent";
export const TRACESTATE_META = "tracestate";
export const BAGGAGE_META = "baggage";

export type TraceContext = Readonly<{
  traceparent?: string;
  tracestate?: string;
  baggage?: string;
}>;

/** Extract the wire strings for the host's W3C propagator. */
export const readTraceContext = (
  meta: JsonObject,
): TraceContext => ({
  ...(typeof meta[TRACEPARENT_META] === "string"
    ? { traceparent: meta[TRACEPARENT_META] }
    : {}),
  ...(typeof meta[TRACESTATE_META] === "string"
    ? { tracestate: meta[TRACESTATE_META] }
    : {}),
  ...(typeof meta[BAGGAGE_META] === "string"
    ? { baggage: meta[BAGGAGE_META] }
    : {}),
});

export type ImplementationInfo = JsonObject &
  Readonly<{ name: string; version: string }>;

export const asImplementationInfo = (
  value: unknown,
): Result<ImplementationInfo, InvalidError> =>
  cast(
    value,
    asJsonObject,
    forProp("name", asSoftStr),
    forProp("version", asSoftStr),
  );

export type LogLevel =
  | "debug"
  | "info"
  | "notice"
  | "warning"
  | "error"
  | "critical"
  | "alert"
  | "emergency";

const logLevels: ReadonlyArray<LogLevel> = [
  "debug",
  "info",
  "notice",
  "warning",
  "error",
  "critical",
  "alert",
  "emergency",
];

export const logLevelRank = (
  level: LogLevel,
): number => logLevels.indexOf(level);

const isLogLevel = (
  value: unknown,
): value is LogLevel =>
  logLevels.some((level) => value === level);

export const asLogLevel = (
  value: unknown,
): Result<LogLevel, InvalidError> =>
  isLogLevel(value)
    ? ok(value)
    : err(invalidWire("Invalid log level"));

const asProgressToken = (
  value: unknown,
): Result<string | number, InvalidError> =>
  typeof value === "string" ||
  (typeof value === "number" &&
    Number.isFinite(value))
    ? ok(value)
    : err(invalidWire("Invalid progress token"));

export type RequestMeta = Readonly<{
  protocolVersion: string;
  clientCapabilities: ClientCapabilities;
  clientInfo: Option<ImplementationInfo>;
  progressToken: Option<string | number>;
  logLevel: Option<LogLevel>;
  raw: JsonObject;
}>;

const decodeRequestMeta = (
  raw: JsonObject,
): Result<RequestMeta, InvalidError> =>
  cast(
    {
      protocolVersion: raw[PROTOCOL_VERSION_META],
      clientCapabilities:
        raw[CLIENT_CAPABILITIES_META],
      clientInfo: raw,
      progressToken: raw,
      logLevel: raw,
      raw,
    },
    forProp("protocolVersion", asSoftStr),
    forProp(
      "clientCapabilities",
      asClientCapabilities,
    ),
    forProp(
      "clientInfo",
      optionalJsonField(
        CLIENT_INFO_META,
        asImplementationInfo,
      ),
    ),
    forProp(
      "progressToken",
      optionalJsonField(
        PROGRESS_TOKEN_META,
        asProgressToken,
      ),
    ),
    forProp(
      "logLevel",
      optionalJsonField(
        LOG_LEVEL_META,
        asLogLevel,
      ),
    ),
  );

export const asRequestMeta = (
  value: unknown,
): Result<RequestMeta, InvalidError> =>
  pipe(
    asJsonObject(value),
    chainResult(decodeRequestMeta),
  );

export const asResultServerInfo = (
  value: unknown,
): Result<
  Option<ImplementationInfo>,
  InvalidError
> =>
  pipe(
    asJsonObject(value),
    chainResult(
      optionalJsonField(
        SERVER_INFO_META,
        asImplementationInfo,
      ),
    ),
  );

export type ResultType =
  "complete" | "input_required";

export const asResultType = (
  value: unknown,
): Result<ResultType, InvalidError> =>
  pipe(
    asJsonObject(value),
    chainResult((result) => {
      const tag = result.resultType;
      return !own(result, "resultType")
        ? ok("complete")
        : tag === "complete" ||
            tag === "input_required"
          ? ok(tag)
          : err(
              invalidWire(
                "Unrecognized MCP result type",
              ),
            );
    }),
  );
