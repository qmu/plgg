import {
  type Option,
  type Result,
  box,
  err,
  isErr,
  isSome,
  none,
  ok,
  some,
} from "plgg";
import {
  type ClientError,
  type ClientMessage,
  type ClientOptions,
  type ClientRequest,
  type ClientResult,
  type ClientTransport,
  type McpClient,
  type RequestOptions,
  clientClosed,
  invalidPayload,
  requestCancelled,
  sessionExpired,
} from "plgg-mcp/domain/model/Client";
import { type ClientCapabilities } from "plgg-mcp/domain/model/Capabilities";
import {
  type JsonObject,
  asJsonObject,
} from "plgg-mcp/domain/model/Json";
import {
  CLIENT_CAPABILITIES_META,
  CLIENT_INFO_META,
  PROTOCOL_VERSION_META,
  asResultType,
} from "plgg-mcp/domain/model/Meta";
import { HEADER_MISMATCH } from "plgg-mcp/domain/model/McpError";
import {
  type ProtocolVersion,
  MODERN_VERSION,
} from "plgg-mcp/domain/model/ProtocolVersion";
import {
  rpcCall,
  rpcFailure,
  rpcNotification,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  INTERNAL_ERROR,
  METHOD_NOT_FOUND,
} from "plgg-mcp/Rpc/model/RpcMessage";
import {
  clientCache,
  isCacheableMethod,
  mergeHeaderParameters,
} from "plgg-mcp/domain/usecase/clientCache";
import {
  continuationParams,
  respondToLegacyInput,
} from "plgg-mcp/domain/usecase/clientInput";
import {
  checkReplyId,
  negotiateClient,
  resultFromReply,
} from "plgg-mcp/domain/usecase/clientNegotiation";
import {
  positiveLimit,
  runClientTask,
} from "plgg-mcp/domain/usecase/clientTask";
import {
  type HeaderParameter,
  compileHeaderParameters,
} from "plgg-mcp/domain/usecase/headerParameters";

export const connect = (
  transport: ClientTransport,
  options: ClientOptions = {},
): ClientResult<McpClient> => {
  const {
    clientInfo = {
      name: "plgg-mcp",
      version: "0.2.0",
    },
    eraMode = "auto",
    extensions,
    inputHandlers = {},
    timeoutMs = 20_000,
    probeTimeoutMs = 2_000,
    maxListPages = 8,
    maxListItems = 4096,
    maxMrtrRoundTrips = 8,
    enableCache = true,
    signal: connectionSignal,
  } = options;
  const controller = new AbortController();
  const cache = clientCache();
  const toolHeaders = new Map<
    string,
    ReadonlyArray<HeaderParameter>
  >();
  const capabilities: ClientCapabilities = {
    ...(extensions === undefined
      ? {}
      : { extensions }),
    ...(inputHandlers.elicitation === undefined
      ? {}
      : { elicitation: { form: {} } }),
    ...(inputHandlers.roots === undefined
      ? {}
      : { roots: {} }),
    ...(inputHandlers.sampling === undefined
      ? {}
      : { sampling: {} }),
  };

  // This connection owns the sequence, authorization generation and shutdown.
  let id = 0;
  let version: ProtocolVersion = MODERN_VERSION;
  let session: Option<string> = none();
  let expired = false;
  let descriptorIdentity = -1;
  let shutdown: Promise<void> | undefined;
  const close = () => {
    if (shutdown !== undefined) return shutdown;
    controller.abort();
    toolHeaders.clear();
    cache.clear();
    shutdown = transport.close();
    return shutdown;
  };
  const run = <T>(
    request: RequestOptions,
    work: (
      signal: AbortSignal,
    ) => ClientResult<T>,
  ): ClientResult<T> => {
    const deadline =
      request.timeoutMs === undefined
        ? timeoutMs
        : request.timeoutMs;
    return expired
      ? Promise.resolve(err(sessionExpired()))
      : controller.signal.aborted
        ? Promise.resolve(err(clientClosed()))
        : !positiveLimit(deadline)
          ? Promise.resolve(
              err(
                invalidPayload(
                  "Invalid MCP request timeout",
                ),
              ),
            )
          : runClientTask(
              request.signal === undefined
                ? [controller.signal]
                : [
                    controller.signal,
                    request.signal,
                  ],
              deadline,
              work,
            );
  };
  const metadata = (
    requestVersion: ProtocolVersion,
    meta: JsonObject = {},
  ): JsonObject =>
    requestVersion === MODERN_VERSION
      ? {
          ...meta,
          [PROTOCOL_VERSION_META]: requestVersion,
          [CLIENT_CAPABILITIES_META]:
            capabilities,
          [CLIENT_INFO_META]: clientInfo,
        }
      : meta;
  const paramsFor = (
    requestVersion: ProtocolVersion,
    params: JsonObject,
    meta: JsonObject = {},
  ): JsonObject =>
    requestVersion === MODERN_VERSION ||
    Object.keys(meta).length > 0
      ? {
          ...params,
          _meta: metadata(requestVersion, meta),
        }
      : params;

  const setupSend = async (
    message: ClientMessage,
    selected: ProtocolVersion,
    sessionId: Option<string>,
    signal: AbortSignal,
  ) => {
    const prepared = await transport.prepare(
      message.content.method,
      signal,
    );
    if (isErr(prepared)) return prepared;
    if (signal.aborted)
      return err(requestCancelled());
    const sent = await prepared.content.exchange(
      message,
      {
        version: selected,
        headerParameters: [],
        session: sessionId,
        signal,
        negotiating: true,
      },
    );
    if (isErr(sent)) return sent;
    const checked = checkReplyId(
      message,
      sent.content,
    );
    return isErr(checked)
      ? checked
      : ok({
          wire: checked.content,
          identity:
            prepared.content.cacheIdentity,
        });
  };

  const request = async <T>(
    operation: ClientRequest,
    signal: AbortSignal,
    decode: (
      payload: JsonObject,
      identity: number,
    ) => Result<T, ClientError>,
  ): ClientResult<T> => {
    const {
      method,
      options: requestOptions,
      toolName,
      observeSubscription,
      headerParams = [],
    } = operation;
    const snapshot = asJsonObject(
      paramsFor(version, operation.params, {
        ...requestOptions.meta,
        ...requestOptions.trace,
      }),
    );
    if (isErr(snapshot))
      return err(
        invalidPayload(
          snapshot.content.content.message,
        ),
      );
    const params = snapshot.content;
    const cacheable =
      enableCache &&
      version === MODERN_VERSION &&
      isCacheableMethod(method);
    const key = JSON.stringify([method, params]);
    const continuable =
      method === "tools/call" ||
      method === "resources/read" ||
      method === "prompts/get";
    const initial = await transport.prepare(
      method,
      signal,
    );
    if (isErr(initial)) return initial;
    if (signal.aborted)
      return err(requestCancelled());
    const identity =
      initial.content.cacheIdentity;
    const cached = cacheable
      ? cache.read(key, identity)
      : none();
    if (isSome(cached))
      return decode(cached.content, identity);
    const known =
      toolName !== undefined &&
      descriptorIdentity === identity
        ? toolHeaders.get(toolName)
        : undefined;
    const headerParameters =
      mergeHeaderParameters(
        known === undefined ? [] : known,
        headerParams,
      );

    // A continuation always starts from the original arguments and sends a fresh ID.
    let extra: JsonObject = {};
    for (
      let round = 0;
      round <= maxMrtrRoundTrips;
      round++
    ) {
      const prepared =
        round === 0
          ? initial
          : await transport.prepare(
              method,
              signal,
            );
      if (isErr(prepared)) return prepared;
      if (signal.aborted)
        return err(requestCancelled());
      if (
        prepared.content.cacheIdentity !==
        identity
      )
        return err(
          invalidPayload(
            "Authorization changed during MCP continuation",
          ),
        );
      if (expired) return err(sessionExpired());
      const frame = rpcCall(
        ++id,
        method,
        some({ ...params, ...extra }),
      );
      const reply =
        await prepared.content.exchange(frame, {
          version,
          headerParameters,
          session,
          signal,
          negotiating: false,
          ...(observeSubscription === undefined
            ? {}
            : { observeSubscription }),
        });
      if (isErr(reply)) {
        if (
          reply.content.__tag === "SessionExpired"
        ) {
          expired = true;
          cache.clear();
          toolHeaders.clear();
        }
        return reply;
      }
      if (signal.aborted)
        return err(requestCancelled());
      const received = Date.now();
      const checked = checkReplyId(
        frame,
        reply.content,
      );
      if (isErr(checked)) return checked;
      const result = resultFromReply(
        checked.content,
      );
      if (isErr(result)) {
        if (
          result.content.__tag ===
            "RemoteRpcError" &&
          result.content.content.code ===
            HEADER_MISMATCH
        ) {
          toolHeaders.clear();
          cache.clear();
        }
        return result;
      }
      const type = asResultType(result.content);
      if (isErr(type))
        return err(
          invalidPayload(
            type.content.content.message,
          ),
        );
      if (type.content === "complete") {
        const decoded = decode(
          result.content,
          identity,
        );
        if (
          cacheable &&
          round === 0 &&
          !isErr(decoded)
        )
          cache.write(
            key,
            identity,
            result.content,
            received,
          );
        return decoded;
      }
      if (
        version !== MODERN_VERSION ||
        !continuable
      )
        return err(
          invalidPayload(
            "Unexpected input_required result",
          ),
        );
      if (round === maxMrtrRoundTrips)
        return err(
          box("MrtrLimitExceeded")(
            maxMrtrRoundTrips,
          ),
        );
      const next = await continuationParams(
        result.content,
        inputHandlers,
        signal,
      );
      if (isErr(next)) return next;
      extra = next.content;
    }
    return err(
      box("MrtrLimitExceeded")(maxMrtrRoundTrips),
    );
  };

  const reverse = (
    frame: Parameters<
      typeof respondToLegacyInput
    >[0],
  ) => {
    const failure = () =>
      rpcFailure(
        some(frame.content.id),
        wireError(
          INTERNAL_ERROR,
          "Client input handler failed",
        ),
      );
    return version === MODERN_VERSION
      ? Promise.resolve(
          rpcFailure(
            some(frame.content.id),
            wireError(
              METHOD_NOT_FOUND,
              "Client method not found",
            ),
          ),
        )
      : run({}, async (signal) =>
          ok(
            await respondToLegacyInput(
              frame,
              inputHandlers,
              signal,
            ),
          ),
        ).then((result) =>
          isErr(result)
            ? failure()
            : result.content,
        );
  };

  const connectOnce =
    async (): ClientResult<McpClient> => {
      if (
        ![
          timeoutMs,
          probeTimeoutMs,
          maxListPages,
          maxListItems,
        ].every(positiveLimit) ||
        !Number.isSafeInteger(
          maxMrtrRoundTrips,
        ) ||
        maxMrtrRoundTrips < 0
      )
        return err(
          invalidPayload(
            "Invalid MCP client limits",
          ),
        );
      transport.listen?.(reverse);
      const result = await run(
        connectionSignal === undefined
          ? {}
          : { signal: connectionSignal },
        (signal) =>
          negotiateClient(
            eraMode,
            {
              probeCanTimeout:
                transport.probeCanTimeout ===
                true,
              discover: () => {
                version = MODERN_VERSION;
                const frame = rpcCall(
                  ++id,
                  "server/discover",
                  some(
                    paramsFor(MODERN_VERSION, {}),
                  ),
                );
                return transport.probeCanTimeout ===
                  true
                  ? runClientTask(
                      [signal],
                      probeTimeoutMs,
                      (probeSignal) =>
                        setupSend(
                          frame,
                          MODERN_VERSION,
                          none(),
                          probeSignal,
                        ),
                    )
                  : setupSend(
                      frame,
                      MODERN_VERSION,
                      none(),
                      signal,
                    );
              },
              initialize: (selected) => {
                version = selected;
                return setupSend(
                  rpcCall(
                    ++id,
                    "initialize",
                    some({
                      protocolVersion: selected,
                      capabilities,
                      clientInfo,
                    }),
                  ),
                  selected,
                  none(),
                  signal,
                );
              },
              initialized: (
                selected,
                sessionId,
              ) => {
                version = selected;
                return setupSend(
                  rpcNotification(
                    "notifications/initialized",
                  ),
                  selected,
                  sessionId,
                  signal,
                );
              },
            },
            transport.eraHint === undefined
              ? none()
              : transport.eraHint.read(),
          ),
      );
      if (isErr(result)) {
        if (
          eraMode === "auto" &&
          (result.content.__tag ===
            "UnsupportedProtocolVersion" ||
            result.content.__tag ===
              "LegacyHttpSseUnsupported" ||
            result.content.__tag ===
              "RemoteRpcError")
        )
          transport.eraHint?.clear();
        return result;
      }
      const {
        peer,
        discovery,
        session: issued,
      } = result.content;
      version = peer.version;
      session = issued;
      if (eraMode === "auto")
        transport.eraHint?.write(version);
      if (enableCache && isSome(discovery))
        cache.write(
          JSON.stringify([
            "server/discover",
            paramsFor(version, {}),
          ]),
          discovery.content.identity,
          discovery.content.result,
          Date.now(),
        );
      return ok({
        peer,
        capabilities,
        limits: {
          pages: maxListPages,
          items: maxListItems,
        },
        run,
        request,
        close,
        rememberTools: (identity, tools) => {
          // A complete catalog replaces the previous schema snapshot atomically.
          descriptorIdentity = identity;
          toolHeaders.clear();
          for (const tool of tools) {
            const headers =
              compileHeaderParameters(
                tool.inputSchema,
              );
            if (
              !isErr(headers) &&
              headers.content.length > 0
            )
              toolHeaders.set(
                tool.name,
                headers.content,
              );
          }
        },
      });
    };
  return connectOnce().then(async (result) => {
    if (isErr(result)) await close();
    return result;
  });
};
