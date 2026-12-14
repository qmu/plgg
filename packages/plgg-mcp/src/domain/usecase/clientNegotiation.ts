import {
  type Option,
  type Result,
  asSoftStr,
  box,
  err,
  isErr,
  isSome,
  none,
  ok,
  some,
} from "plgg";
import {
  INVALID_REQUEST,
  METHOD_NOT_FOUND,
} from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type ClientError,
  type ClientMessage,
  type ClientPeer,
  type ClientResult,
  type EraMode,
  type TransportReply,
  invalidPayload,
  remoteRpcError,
} from "plgg-mcp/domain/model/Client";
import { asServerCapabilities } from "plgg-mcp/domain/model/Capabilities";
import {
  type JsonObject,
  decodeArray,
  isJsonObject,
  optionalJsonField,
} from "plgg-mcp/domain/model/Json";
import {
  HEADER_MISMATCH,
  LEGACY_RESOURCE_NOT_FOUND,
  MISSING_REQUIRED_CLIENT_CAPABILITY,
  UNSUPPORTED_PROTOCOL_VERSION,
} from "plgg-mcp/domain/model/McpError";
import {
  asImplementationInfo,
  asResultServerInfo,
  asResultType,
} from "plgg-mcp/domain/model/Meta";
import {
  type LegacyVersion,
  type ProtocolVersion,
  MODERN_VERSION,
  SUPPORTED_VERSIONS,
} from "plgg-mcp/domain/model/ProtocolVersion";
import { type RpcWireError } from "plgg-mcp/domain/model/RpcMessage";

type Negotiation = Readonly<{
  peer: ClientPeer;
  session: Option<string>;
  discovery: Option<
    Readonly<{
      result: JsonObject;
      identity: number;
    }>
  >;
}>;
type Reply = Readonly<{
  wire: TransportReply;
  identity: number;
}>;
type Setup = Readonly<{
  discover: () => ClientResult<Reply>;
  probeCanTimeout: boolean;
  initialize: (
    version: LegacyVersion,
  ) => ClientResult<Reply>;
  initialized: (
    version: LegacyVersion,
    session: Option<string>,
  ) => ClientResult<Reply>;
}>;

const successStatus = (
  status: number | undefined,
): boolean =>
  status === undefined ||
  (status >= 200 && status < 300);

export const httpStatusFailure = (
  status: number,
) => box("HttpStatusFailure")(status);

export const resultFromReply = ({
  reply,
  status,
}: TransportReply): Result<
  JsonObject,
  ClientError
> =>
  isSome(reply)
    ? reply.content.__tag === "RpcFailure"
      ? err(
          remoteRpcError(
            reply.content.content.error,
          ),
        )
      : status === undefined ||
          successStatus(status)
        ? ok(reply.content.content.result)
        : err(httpStatusFailure(status))
    : status !== undefined &&
        !successStatus(status)
      ? err(httpStatusFailure(status))
      : err(
          invalidPayload("MCP reply is missing"),
        );

export const checkReplyId = (
  message: ClientMessage,
  response: TransportReply,
): Result<TransportReply, ClientError> => {
  const { reply } = response;
  if (!isSome(reply)) return ok(response);
  if (message.__tag !== "RpcCall")
    return err(
      invalidPayload(
        "Unexpected notification reply",
      ),
    );
  const answer = reply.content;
  const id =
    answer.__tag === "RpcSuccess"
      ? some(answer.content.id)
      : answer.content.id;
  // An HTTP error can report that the envelope was rejected before an ID was read.
  return (isSome(id) &&
    id.content === message.content.id) ||
    (!isSome(id) &&
      response.status !== undefined &&
      !successStatus(response.status))
    ? ok(response)
    : err(
        invalidPayload(
          "MCP response ID does not match its request",
        ),
      );
};

export const asPeer = (
  version: ProtocolVersion,
  payload: JsonObject,
  supportedVersions: ReadonlyArray<string>,
): Result<ClientPeer, ClientError> => {
  const capabilities = asServerCapabilities(
    payload.capabilities,
  );
  const instructions = optionalJsonField(
    "instructions",
    asSoftStr,
  )(payload);
  const info =
    version === MODERN_VERSION
      ? modernServerInfo(payload)
      : optionalJsonField(
          "serverInfo",
          asImplementationInfo,
        )(payload);
  if (
    isErr(capabilities) ||
    isErr(instructions) ||
    isErr(info)
  )
    return err(
      invalidPayload(
        "Invalid MCP peer description",
      ),
    );
  return ok({
    version,
    supportedVersions,
    capabilities: capabilities.content,
    instructions: instructions.content,
    serverInfo: info.content,
  });
};

const modernServerInfo = (
  payload: JsonObject,
) => {
  const info = optionalJsonField(
    "_meta",
    asResultServerInfo,
  )(payload);
  return isErr(info)
    ? info
    : ok(
        isSome(info.content)
          ? info.content.content
          : none(),
      );
};

const versions = decodeArray(asSoftStr);
const unsupported = (
  offered: ReadonlyArray<string>,
) => box("UnsupportedProtocolVersion")(offered);

export const asDiscoveryPeer = (
  payload: JsonObject,
): Result<ClientPeer, ClientError> => {
  const supported = versions(
    payload.supportedVersions,
  );
  const type = asResultType(payload);
  return isErr(supported) ||
    isErr(type) ||
    type.content !== "complete"
    ? err(
        invalidPayload(
          "Invalid MCP discovery result",
        ),
      )
    : supported.content.includes(MODERN_VERSION)
      ? asPeer(
          MODERN_VERSION,
          payload,
          supported.content,
        )
      : err(unsupported(supported.content));
};

const legacySetup = async (
  setup: Setup,
  version: LegacyVersion,
  accepted: ReadonlyArray<string>,
  allowSplit: boolean,
): ClientResult<Negotiation> => {
  const reply = await setup.initialize(version);
  if (isErr(reply)) return reply;
  const { wire } = reply.content;
  if (
    allowSplit &&
    !isSome(wire.reply) &&
    (wire.status === 400 ||
      wire.status === 404 ||
      wire.status === 405)
  )
    return err(
      box("LegacyHttpSseUnsupported")(
        wire.status,
      ),
    );
  const result = resultFromReply(wire);
  if (isErr(result)) return result;
  const offered = result.content.protocolVersion;
  if (
    offered === "2024-11-05" &&
    wire.status !== undefined &&
    allowSplit
  )
    return err(
      box("LegacyHttpSseUnsupported")(
        wire.status,
      ),
    );
  if (
    (offered !== "2025-11-25" &&
      offered !== "2025-06-18") ||
    !accepted.includes(offered)
  )
    return err(
      unsupported(
        typeof offered === "string"
          ? [offered]
          : [],
      ),
    );
  const peer = asPeer(offered, result.content, [
    offered,
  ]);
  if (isErr(peer)) return peer;
  const session =
    wire.session === undefined
      ? none()
      : some(wire.session);
  const initialized = await setup.initialized(
    offered,
    session,
  );
  if (isErr(initialized)) return initialized;
  const notice = initialized.content.wire;
  if (
    notice.status !== undefined &&
    !successStatus(notice.status)
  )
    return err(httpStatusFailure(notice.status));
  return ok({
    peer: peer.content,
    session,
    discovery: none(),
  });
};

const recognizedModern = (code: number) =>
  code === HEADER_MISMATCH ||
  code === MISSING_REQUIRED_CLIENT_CAPABILITY ||
  code === UNSUPPORTED_PROTOCOL_VERSION;

const canFallBack = ({
  status,
  reply,
}: TransportReply): boolean => {
  const code =
    isSome(reply) &&
    reply.content.__tag === "RpcFailure"
      ? reply.content.content.error.code
      : 0;
  if (recognizedModern(code)) return false;
  if (status === undefined) return code !== 0;
  if (status === 400)
    return (
      !isSome(reply) ||
      reply.content.__tag === "RpcFailure"
    );
  if (status === 404)
    return !isSome(reply) || code === -32001;
  if (status === 405) return !isSome(reply);
  return (
    successStatus(status) &&
    (code === METHOD_NOT_FOUND ||
      code === LEGACY_RESOURCE_NOT_FOUND ||
      code === INVALID_REQUEST)
  );
};

const negotiateVersion = (
  error: RpcWireError,
  setup: Setup,
): ClientResult<Negotiation> => {
  const data = isSome(error.data)
    ? error.data.content
    : {};
  if (
    !isJsonObject(data) ||
    data.requested !== MODERN_VERSION
  )
    return Promise.resolve(
      err(
        invalidPayload(
          "Invalid unsupported-version details",
        ),
      ),
    );
  const offered = versions(data.supported);
  if (isErr(offered))
    return Promise.resolve(
      err(
        invalidPayload(
          "Invalid supported versions",
        ),
      ),
    );
  // This release has one modern revision. An advertised common legacy revision
  // is an explicit counteroffer, so start the handshake for that revision.
  const mutual = SUPPORTED_VERSIONS.find(
    (version) =>
      version !== MODERN_VERSION &&
      offered.content.includes(version),
  );
  return mutual === undefined ||
    mutual === MODERN_VERSION
    ? Promise.resolve(
        err(unsupported(offered.content)),
      )
    : legacySetup(setup, mutual, [mutual], false);
};

export const negotiateClient = async (
  mode: EraMode,
  setup: Setup,
  hint: Option<ProtocolVersion>,
): ClientResult<Negotiation> => {
  if (mode !== "auto" && mode !== MODERN_VERSION)
    return legacySetup(
      setup,
      mode,
      [mode],
      false,
    );
  const legacy = (version: LegacyVersion) =>
    legacySetup(
      setup,
      version,
      SUPPORTED_VERSIONS,
      true,
    );
  if (
    mode === "auto" &&
    isSome(hint) &&
    hint.content !== MODERN_VERSION
  ) {
    const cached = await legacy(hint.content);
    if (!isErr(cached)) return cached;
    if (
      cached.content.__tag !==
        "LegacyHttpSseUnsupported" &&
      !(
        cached.content.__tag ===
          "RemoteRpcError" &&
        cached.content.content.code ===
          METHOD_NOT_FOUND
      )
    )
      return cached;
  }
  const probe = await setup.discover();
  if (isErr(probe))
    return mode === "auto" &&
      setup.probeCanTimeout &&
      probe.content.__tag === "RequestTimeout"
      ? legacy("2025-11-25")
      : probe;
  const { wire, identity } = probe.content;
  const result = resultFromReply(wire);
  if (isErr(result)) {
    const error = result.content;
    if (
      mode === "auto" &&
      error.__tag === "RemoteRpcError" &&
      error.content.code ===
        UNSUPPORTED_PROTOCOL_VERSION
    )
      return negotiateVersion(
        error.content,
        setup,
      );
    return mode === "auto" && canFallBack(wire)
      ? legacy("2025-11-25")
      : result;
  }
  const peer = asDiscoveryPeer(result.content);
  return isErr(peer)
    ? peer
    : ok({
        peer: peer.content,
        session: none(),
        discovery: some({
          result: result.content,
          identity,
        }),
      });
};
