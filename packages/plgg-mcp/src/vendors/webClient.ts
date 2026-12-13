import {
  type Option,
  type Result,
  box,
  err,
  fromNullable,
  isErr,
  isSome,
  match,
  none,
  ok,
  some,
  tryCatch,
} from "plgg";
import {
  type AuthChallenge,
  type AuthProvider,
  type ClientError,
  type ClientMessage,
  type ClientOptions,
  type ClientReply,
  type ClientResult,
  type ClientTransport,
  type ExchangeOptions,
  type TransportReply,
  invalidPayload,
  remoteRpcError,
  requestCancelled,
  sessionExpired,
  transportFailure,
} from "plgg-mcp/domain/model/Client";
import {
  type ProtocolVersion,
  MODERN_VERSION,
  rpcWireEra,
} from "plgg-mcp/domain/model/ProtocolVersion";
import {
  type RpcFailure,
  type RpcNotification,
  type RpcSuccess,
  rpcCall$,
  rpcFailure$,
  rpcNotification$,
  rpcSuccess$,
} from "plgg-mcp/domain/model/RpcMessage";
import { connect } from "plgg-mcp/domain/usecase/connect";
import { httpStatusFailure } from "plgg-mcp/domain/usecase/clientNegotiation";
import {
  positiveLimit,
  runClientTask,
} from "plgg-mcp/domain/usecase/clientTask";
import { buildHeaderMirror } from "plgg-mcp/domain/usecase/headerMirror";
import { parseFrame } from "plgg-mcp/domain/usecase/parseFrame";
import { serializeFrame } from "plgg-mcp/domain/usecase/serializeFrame";
import { createSseDecoder } from "plgg-mcp/domain/usecase/sseCodec";

import { type RpcId } from "plgg-mcp/Rpc/model/RpcMessage";

type FetchRequest = (
  request: Request,
) => Promise<Response>;
export type HttpTransportOptions = Readonly<{
  fetch?: FetchRequest;
  auth?: AuthProvider;
  sendInitializeVersion?: boolean;
  maxRequestBytes?: number;
  maxResponseBytes?: number;
}>;
export type HttpClientOptions = ClientOptions &
  HttpTransportOptions;

const defaultFetch: FetchRequest = (request) =>
  fetch(request);
const accept =
  "application/json, text/event-stream";
const sessionHeader = "Mcp-Session-Id";
const isSetupStatus = (status: number) =>
  status === 400 ||
  status === 404 ||
  status === 405;

const eraHints = new WeakMap<
  FetchRequest,
  Map<string, ProtocolVersion>
>();

const eraHintFor = (
  fetchRequest: FetchRequest,
  url: string,
): NonNullable<ClientTransport["eraHint"]> => {
  const known = eraHints.get(fetchRequest);
  const entries =
    known === undefined
      ? new Map<string, ProtocolVersion>()
      : known;
  if (known === undefined)
    eraHints.set(fetchRequest, entries);
  return {
    read: () => fromNullable(entries.get(url)),
    write: (version) => {
      if (
        entries.size >= 128 &&
        !entries.has(url)
      ) {
        const first = entries.keys().next();
        if (!first.done)
          entries.delete(first.value);
      }
      entries.set(url, version);
    },
    clear: () => {
      entries.delete(url);
    },
  };
};

const readFrames = async (
  reader: ReadableStreamDefaultReader<Uint8Array>,
  stream: boolean,
  limit: number,
  options: ExchangeOptions,
  status: number,
  id: Option<RpcId>,
): ClientResult<Option<ClientReply>> => {
  const sse = createSseDecoder({
    maxLineBytes: limit,
    maxEventBytes: limit,
  });
  if (isErr(sse))
    return err(
      invalidPayload(
        "Invalid SSE response limits",
      ),
    );
  const decoder = new TextDecoder("utf-8", {
    fatal: true,
  });
  const allowBare =
    options.negotiating && isSetupStatus(status);
  const decode = (
    frame: string,
  ): Result<Option<ClientReply>, ClientError> => {
    // Accept both era-specific encodings of an error without an ID.
    const parsed = parseFrame(frame);
    if (isErr(parsed))
      return allowBare
        ? ok(none())
        : err(
            invalidPayload(
              parsed.content.message,
            ),
          );
    type Decoded = Result<
      Option<ClientReply>,
      ClientError
    >;
    const answer = (
      reply: RpcFailure | RpcSuccess,
    ): Decoded => ok(some(reply));
    return match(parsed.content)(
      [rpcFailure$(), answer],
      [rpcSuccess$(), answer],
      [
        rpcNotification$(),
        (notice: RpcNotification): Decoded => {
          if (!stream)
            return err(
              invalidPayload(
                "Unexpected HTTP notification response",
              ),
            );
          if (
            options.observeSubscription ===
              undefined ||
            !isSome(id)
          )
            return ok(none());
          const observed =
            options.observeSubscription(
              notice,
              id.content,
            );
          return isErr(observed)
            ? observed
            : ok(none());
        },
      ],
      [
        rpcCall$(),
        (): Decoded =>
          err(
            invalidPayload(
              "Unexpected server request on HTTP response",
            ),
          ),
      ],
    );
  };
  let bytes = 0;
  const text: string[] = [];
  // Read one bounded response. Stop and release the reader at the final SSE reply.
  for (;;) {
    const chunk = await reader.read();
    if (options.signal.aborted)
      return err(requestCancelled());
    if (chunk.done) {
      if (stream) {
        const finished = sse.content.finish();
        return isErr(finished) || !allowBare
          ? err(
              invalidPayload(
                "SSE response ended without a reply",
              ),
            )
          : ok(none());
      }
      text.push(decoder.decode());
      return decode(text.join(""));
    }
    if (
      !stream ||
      options.observeSubscription === undefined
    )
      bytes += chunk.value.byteLength;
    if (bytes > limit)
      return err(
        invalidPayload(
          "HTTP response exceeds the size limit",
        ),
      );
    if (!stream) {
      text.push(
        decoder.decode(chunk.value, {
          stream: true,
        }),
      );
      continue;
    }
    const frames = sse.content.push(chunk.value);
    if (isErr(frames))
      return err(
        invalidPayload(
          frames.content.content.message,
        ),
      );
    let reply: Option<ClientReply> = none();
    for (const frame of frames.content) {
      if (
        isSome(reply) &&
        options.observeSubscription !== undefined
      )
        return err(
          invalidPayload(
            "Unexpected message after subscription closure",
          ),
        );
      const decoded = decode(frame);
      if (isErr(decoded)) return decoded;
      if (isSome(decoded.content)) {
        if (isSome(reply))
          return err(
            invalidPayload(
              "Multiple replies on an MCP response stream",
            ),
          );
        reply = decoded.content;
      }
    }
    if (isSome(reply)) return ok(reply);
  }
};

const checkedResponse = async (
  response: Response,
  message: ClientMessage,
  options: ExchangeOptions,
  maxBytes: number,
): ClientResult<TransportReply> => {
  const { status, headers, body } = response;
  const base = { status, reply: none() };
  const media = headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase();
  if (status === 404 && isSome(options.session)) {
    void body?.cancel().catch(() => {});
    return err(sessionExpired());
  }
  if (
    status < 200 ||
    (status >= 300 &&
      status !== 400 &&
      status !== 404 &&
      status !== 405)
  ) {
    void body?.cancel().catch(() => {});
    return err(httpStatusFailure(status));
  }
  const notification =
    message.__tag === "RpcNotification";
  if (
    notification ||
    body === null ||
    (media !== "application/json" &&
      media !== "text/event-stream")
  ) {
    void body?.cancel().catch(() => {});
    if (
      notification &&
      status >= 200 &&
      status < 300
    )
      return ok(base);
    if (
      options.negotiating &&
      isSetupStatus(status)
    )
      return ok(base);
    return status >= 300
      ? err(httpStatusFailure(status))
      : err(
          invalidPayload(
            "Invalid MCP HTTP response content type or body",
          ),
        );
  }
  const reader = body.getReader();
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  options.signal.addEventListener(
    "abort",
    cancel,
    { once: true },
  );
  const read = await tryCatch(
    async () =>
      readFrames(
        reader,
        media === "text/event-stream",
        maxBytes,
        options,
        status,
        message.__tag === "RpcCall"
          ? some(message.content.id)
          : none(),
      ),
    () =>
      invalidPayload(
        "Unreadable MCP HTTP response",
      ),
  )(undefined).finally(() => {
    options.signal.removeEventListener(
      "abort",
      cancel,
    );
    cancel();
    reader.releaseLock();
  });
  if (isErr(read)) return read;
  if (isErr(read.content)) return read.content;
  const reply = read.content.content;
  const session =
    message.__tag === "RpcCall" &&
    message.content.method === "initialize" &&
    isSome(reply) &&
    reply.content.__tag === "RpcSuccess" &&
    reply.content.content.id ===
      message.content.id &&
    status >= 200 &&
    status < 300
      ? fromNullable(headers.get(sessionHeader))
      : none();
  return isSome(session) &&
    !/^[!-~]{1,256}$/.test(session.content)
    ? err(
        invalidPayload("Invalid MCP session ID"),
      )
    : ok({
        ...base,
        reply,
        ...(isSome(session)
          ? { session: session.content }
          : {}),
      });
};

export const httpTransport = (
  endpoint: string,
  {
    fetch: fetchRequest = defaultFetch,
    auth,
    sendInitializeVersion = false,
    maxRequestBytes = 1024 * 1024,
    maxResponseBytes = 4 * 1024 * 1024,
  }: HttpTransportOptions = {},
): Result<ClientTransport, ClientError> => {
  const parsed = tryCatch(
    () => new URL(endpoint),
    () =>
      invalidPayload("Invalid MCP endpoint URL"),
  )(undefined);
  if (isErr(parsed)) return parsed;
  const url = parsed.content;
  const loopback = [
    "localhost",
    "127.0.0.1",
    "[::1]",
  ].includes(url.hostname);
  if (
    (url.protocol !== "https:" &&
      !(loopback && url.protocol === "http:")) ||
    url.username !== "" ||
    url.password !== "" ||
    url.hash !== "" ||
    !positiveLimit(maxRequestBytes) ||
    !positiveLimit(maxResponseBytes)
  )
    return err(
      invalidPayload(
        "Invalid MCP HTTP endpoint or limits",
      ),
    );

  // A credential change retires the previous private cache and schema partition.
  let identity = 0;
  let lastHeaders = "";
  let cleanup: Option<Headers> = none();
  const send = async (
    message: ClientMessage,
    options: ExchangeOptions,
    credentials: Headers,
  ): ClientResult<TransportReply> => {
    const mirrors = buildHeaderMirror(
      message,
      options.version === MODERN_VERSION
        ? {
            era: "modern",
            parameters: options.headerParameters,
          }
        : {
            era: "legacy",
            version: options.version,
            sendInitializeVersion,
          },
    );
    if (isErr(mirrors))
      return err(remoteRpcError(mirrors.content));
    const frame = serializeFrame(
      message,
      rpcWireEra(options.version),
    );
    if (isErr(frame))
      return err(
        invalidPayload(
          frame.content.content.message,
        ),
      );
    if (
      new TextEncoder().encode(frame.content)
        .length > maxRequestBytes
    )
      return err(
        invalidPayload(
          "HTTP request exceeds the size limit",
        ),
      );
    const headers = new Headers(credentials);
    Object.entries(mirrors.content).forEach(
      ([name, value]) => headers.set(name, value),
    );
    headers.set("accept", accept);
    headers.set(
      "content-type",
      "application/json",
    );
    if (isSome(options.session))
      headers.set(
        sessionHeader,
        options.session.content,
      );
    const fetched = await tryCatch(
      async () =>
        fetchRequest(
          new Request(url, {
            method: "POST",
            headers,
            body: frame.content,
            redirect: "manual",
            credentials: "omit",
            signal: options.signal,
          }),
        ),
      () =>
        transportFailure(
          "MCP HTTP request failed",
        ),
    )(undefined);
    if (isErr(fetched)) return fetched;
    const response = fetched.content;
    if (
      options.signal.aborted ||
      response.redirected ||
      response.type === "opaqueredirect" ||
      (response.status >= 300 &&
        response.status < 400)
    ) {
      void response.body
        ?.cancel()
        .catch(() => {});
      return options.signal.aborted
        ? err(requestCancelled())
        : err(
            transportFailure(
              "MCP HTTP redirect refused",
            ),
          );
    }
    if (response.status === 401) {
      const challenge: AuthChallenge = {
        status: 401,
        wwwAuthenticate: fromNullable(
          response.headers.get(
            "www-authenticate",
          ),
        ),
      };
      void response.body
        ?.cancel()
        .catch(() => {});
      void tryCatch(async () =>
        auth?.onUnauthorized?.(challenge, {
          url: url.href,
          method: message.content.method,
          signal: options.signal,
        }),
      )(undefined);
      return err(box("Unauthorized")(challenge));
    }
    const reply = await checkedResponse(
      response,
      message,
      options,
      maxResponseBytes,
    );
    if (isErr(reply)) {
      if (
        reply.content.__tag === "SessionExpired"
      )
        cleanup = none();
      return reply;
    }
    if (
      reply.content.session !== undefined &&
      options.version !== MODERN_VERSION
    ) {
      const sessionHeaders = new Headers(
        credentials,
      );
      sessionHeaders.set(
        sessionHeader,
        reply.content.session,
      );
      sessionHeaders.set(
        "mcp-protocol-version",
        options.version,
      );
      cleanup = some(sessionHeaders);
    } else if (
      message.content.method ===
        "notifications/initialized" &&
      isSome(cleanup)
    ) {
      // The peer may have counteroffered a different legacy revision.
      cleanup.content.set(
        "mcp-protocol-version",
        options.version,
      );
    }
    return reply;
  };
  return ok({
    ...(auth === undefined
      ? {
          eraHint: eraHintFor(
            fetchRequest,
            url.href,
          ),
        }
      : {}),
    prepare: async (method, signal) => {
      const supplied =
        auth === undefined
          ? ok({})
          : await auth.headers({
              url: url.href,
              method,
              signal,
            });
      if (isErr(supplied)) return supplied;
      const normalized = tryCatch(
        () => new Headers(supplied.content),
        () =>
          invalidPayload(
            "Invalid MCP authorization headers",
          ),
      )(undefined);
      if (isErr(normalized)) return normalized;
      const headers = normalized.content;
      for (const name of Array.from(
        headers.keys(),
      )) {
        if (
          name === "accept" ||
          name === "content-type" ||
          name === "mcp-session-id" ||
          name === "mcp-protocol-version" ||
          name === "mcp-method" ||
          name === "mcp-name" ||
          name.startsWith("mcp-param-")
        )
          return err(
            invalidPayload(
              "Authorization headers overlap MCP protocol headers",
            ),
          );
      }
      const fingerprint = JSON.stringify(
        Array.from(headers.entries()),
      );
      if (fingerprint !== lastHeaders) {
        lastHeaders = fingerprint;
        identity++;
      }
      return ok({
        cacheIdentity: identity,
        exchange: (message, options) =>
          send(message, options, headers),
      });
    },
    close: async () => {
      const request = cleanup;
      cleanup = none();
      if (isSome(request)) {
        await runClientTask(
          [],
          1_000,
          async (signal) => {
            const response = await fetchRequest(
              new Request(url, {
                method: "DELETE",
                headers: request.content,
                redirect: "manual",
                credentials: "omit",
                signal,
              }),
            );
            void response.body
              ?.cancel()
              .catch(() => {});
            return ok(undefined);
          },
        );
      }
    },
  });
};

export const connectHttp = async (
  endpoint: string,
  options: HttpClientOptions = {},
) => {
  const transport = httpTransport(
    endpoint,
    options,
  );
  return isErr(transport)
    ? transport
    : connect(transport.content, options);
};
