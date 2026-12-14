import {
  type Box,
  type Option,
  type Result,
  box,
} from "plgg";
import {
  type ClientCapabilities,
  type Extensions,
  type ServerCapabilities,
} from "plgg-mcp/domain/model/Capabilities";
import {
  type ImplementationInfo,
  type TraceContext,
} from "plgg-mcp/domain/model/Meta";
import { type JsonObject } from "plgg-mcp/domain/model/Json";
import { type ProtocolVersion } from "plgg-mcp/domain/model/ProtocolVersion";
import {
  type RpcCall,
  type RpcNotification,
  type RpcFailure,
  type RpcSuccess,
  type RpcWireError,
} from "plgg-mcp/domain/model/RpcMessage";
import { type RpcId } from "plgg-mcp/Rpc/model/RpcMessage";
import { type ToolDescriptor } from "plgg-mcp/domain/model/Server";
import { type HeaderParameter } from "plgg-mcp/domain/usecase/headerParameters";

export type ClientError =
  | Box<"TransportFailure", string>
  | Box<"InvalidWirePayload", string>
  | Box<"RemoteRpcError", RpcWireError>
  | Box<"HttpStatusFailure", number>
  | Box<"Unauthorized", AuthChallenge>
  | Box<"SessionExpired", string>
  | Box<"LegacyHttpSseUnsupported", number>
  | Box<
      "UnsupportedProtocolVersion",
      ReadonlyArray<string>
    >
  | Box<"UnsupportedCapability", string>
  | Box<"RequestCancelled", string>
  | Box<"RequestTimeout", number>
  | Box<"ClientClosed", string>
  | Box<"PaginationLimitExceeded", string>
  | Box<"MrtrLimitExceeded", number>
  | Box<"MrtrHandlerMissing", string>;

export const transportFailure = (
  message: string,
) => box("TransportFailure")(message);
export const invalidPayload = (message: string) =>
  box("InvalidWirePayload")(message);
export const remoteRpcError = (
  error: RpcWireError,
) => box("RemoteRpcError")(error);
export const requestCancelled = () =>
  box("RequestCancelled")(
    "MCP request cancelled",
  );
export const sessionExpired = () =>
  box("SessionExpired")(
    "MCP legacy HTTP session expired",
  );
export const clientClosed = () =>
  box("ClientClosed")("MCP client closed");

export type ClientResult<T> = Promise<
  Result<T, ClientError>
>;
export type EraMode = "auto" | ProtocolVersion;
export type InputHandler = (
  params: JsonObject,
  signal: AbortSignal,
) => ClientResult<JsonObject>;
export type InputHandlers = Readonly<{
  elicitation?: InputHandler;
  sampling?: InputHandler;
  roots?: InputHandler;
}>;
export type ClientOptions = Readonly<{
  eraMode?: EraMode;
  clientInfo?: ImplementationInfo;
  extensions?: Extensions;
  inputHandlers?: InputHandlers;
  timeoutMs?: number;
  probeTimeoutMs?: number;
  maxListPages?: number;
  maxListItems?: number;
  maxMrtrRoundTrips?: number;
  enableCache?: boolean;
  signal?: AbortSignal;
}>;
export type RequestOptions = Readonly<{
  signal?: AbortSignal;
  timeoutMs?: number;
  meta?: JsonObject;
  /** W3C values supplied by the caller's trace propagator. */
  trace?: TraceContext;
}>;
export type CallToolOptions = RequestOptions &
  Readonly<{
    headerParams?: ReadonlyArray<HeaderParameter>;
  }>;
export type ClientPeer = Readonly<{
  version: ProtocolVersion;
  supportedVersions: ReadonlyArray<string>;
  capabilities: ServerCapabilities;
  serverInfo: Option<ImplementationInfo>;
  instructions: Option<string>;
}>;

export type AuthChallenge = Readonly<{
  status: 401;
  wwwAuthenticate: Option<string>;
}>;
export type ClientAuthContext = Readonly<{
  url: string;
  method: string;
  signal: AbortSignal;
}>;
export type AuthHeaders = Readonly<
  Record<string, string>
>;
export type AuthProvider = Readonly<{
  headers: (
    context: ClientAuthContext,
  ) => ClientResult<AuthHeaders>;
  /** Observe the challenge. The caller controls reissuing the operation. */
  onUnauthorized?: (
    challenge: AuthChallenge,
    context: ClientAuthContext,
  ) => void | Promise<void>;
}>;

export type ClientMessage =
  RpcCall | RpcNotification;
export type ClientReply = RpcSuccess | RpcFailure;
export type TransportReply = Readonly<{
  reply: Option<ClientReply>;
  status?: number;
  session?: string;
}>;
export type SubscriptionObserver = (
  frame: RpcNotification,
  id: RpcId,
) => Result<void, ClientError>;
export type ExchangeOptions = Readonly<{
  version: ProtocolVersion;
  headerParameters: ReadonlyArray<HeaderParameter>;
  session: Option<string>;
  signal: AbortSignal;
  negotiating: boolean;
  observeSubscription?: SubscriptionObserver;
}>;
export type PreparedExchange = Readonly<{
  /** Opaque authorization partition within this transport. */
  cacheIdentity: number;
  exchange: (
    message: ClientMessage,
    options: ExchangeOptions,
  ) => ClientResult<TransportReply>;
}>;
export type ClientTransport = Readonly<{
  prepare: (
    method: string,
    signal: AbortSignal,
  ) => ClientResult<PreparedExchange>;
  close: () => Promise<void>;
  listen?: (
    respond: (
      request: RpcCall,
    ) => Promise<ClientReply>,
  ) => void;
  eraHint?: Readonly<{
    read: () => Option<ProtocolVersion>;
    write: (version: ProtocolVersion) => void;
    clear: () => void;
  }>;
  probeCanTimeout?: boolean;
}>;

export type ClientRequest = Readonly<{
  method: string;
  params: JsonObject;
  options: RequestOptions;
  headerParams?: ReadonlyArray<HeaderParameter>;
  toolName?: string;
  observeSubscription?: SubscriptionObserver;
}>;

export type McpClient = Readonly<{
  peer: ClientPeer;
  capabilities: ClientCapabilities;
  limits: Readonly<{
    pages: number;
    items: number;
  }>;
  run: <T>(
    options: RequestOptions,
    work: (
      signal: AbortSignal,
    ) => ClientResult<T>,
  ) => ClientResult<T>;
  request: <T>(
    request: ClientRequest,
    signal: AbortSignal,
    decode: (
      payload: JsonObject,
      cacheIdentity: number,
    ) => Result<T, ClientError>,
  ) => ClientResult<T>;
  rememberTools: (
    identity: number,
    tools: ReadonlyArray<ToolDescriptor>,
  ) => void;
  close: () => Promise<void>;
}>;
