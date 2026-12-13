import {
  type Option,
  type Result,
  err,
  getOr,
  isErr,
  isSome,
  none,
  ok,
  some,
  tryCatch,
} from "plgg";
import {
  type LegacySessionBinding,
  type LegacySessions,
} from "plgg-mcp/domain/model/LegacySession";
import {
  type McpServer,
  internalError,
} from "plgg-mcp/domain/model/Server";
import {
  type RpcFailure,
  type RpcNotification,
  type RpcSuccess,
  rpcFailure,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  type ProtocolVersion,
  MODERN_VERSION,
  isProtocolVersion,
  rpcWireEra,
} from "plgg-mcp/domain/model/ProtocolVersion";
import {
  type HttpMessage,
  httpStatus,
  prepareHttpMessage,
} from "plgg-mcp/domain/usecase/serverHttp";
import {
  executeAsync,
  finishRequest,
  planRequest,
} from "plgg-mcp/domain/usecase/serverDispatch";
import {
  initializedNotice,
  readServerMessage,
  requestId,
  versionParams,
} from "plgg-mcp/domain/usecase/serverRequest";
import { serializeFrame } from "plgg-mcp/domain/usecase/serializeFrame";
import { encodeSseEvent } from "plgg-mcp/domain/usecase/sseCodec";
import {
  METHOD_NOT_FOUND,
  PARSE_ERROR,
} from "plgg-mcp/Rpc/model/RpcMessage";
import { LEGACY_RESOURCE_NOT_FOUND } from "plgg-mcp/domain/model/McpError";

import { type JsonObject } from "plgg-mcp/domain/model/Json";
import { type NotificationSink } from "plgg-mcp/domain/model/ServerStreams";
import { canContinue } from "plgg-mcp/domain/usecase/serverInput";
import { notificationSettings } from "plgg-mcp/domain/usecase/serverStreams";

import {
  type ProtectedResourceMetadata,
  protectedResourceMetadataRoute,
} from "plgg-mcp/vendors/protectedResource";

export type AuthenticationFailure = Readonly<{
  status: 401 | 403;
  headers?: Readonly<Record<string, string>>;
}>;

export type RequestAuthenticator = (
  request: Request,
) =>
  | Result<Option<string>, AuthenticationFailure>
  | Promise<
      Result<
        Option<string>,
        AuthenticationFailure
      >
    >;

export type McpFetchOptions = Readonly<{
  allowedOrigins?: ReadonlyArray<string>;
  authenticate?: RequestAuthenticator;
  maxRequestBytes?: number;
  maxResponseBytes?: number;
  preferSse?: boolean;
  legacySessions?: LegacySessions;
  protectedResource?: ProtectedResourceMetadata;
}>;

type Reply = RpcSuccess | RpcFailure;
type ReplyFormat = "json" | "sse";
const jsonMedia = "application/json";
const sseMedia = "text/event-stream";
const sessionHeader = "Mcp-Session-Id";
const defaultLimit = 1_048_576;
const encoder = new TextEncoder();

const empty = (
  status: number,
  headers: Readonly<Record<string, string>> = {},
): Response =>
  new Response(null, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...headers,
    },
  });

const mediaType = (header: string): string =>
  header
    .split(";", 1)
    .join("")
    .trim()
    .toLowerCase();

const acceptQuality = (
  accept: string,
  media: string,
): number =>
  accept.split(",").reduce(
    (best, entry) => {
      const [range, ...params] = entry
        .trim()
        .toLowerCase()
        .split(";");
      const type = range?.trim();
      const specificity =
        type === media
          ? 2
          : type === media.split("/")[0] + "/*"
            ? 1
            : type === "*/*"
              ? 0
              : -1;
      if (specificity < 0) return best;
      const quality = params.find((param) =>
        /^\s*q\s*=/.test(param),
      );
      const raw = quality?.split("=")[1]?.trim();
      const q =
        raw === undefined
          ? 1
          : /^(0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(
                raw,
              )
            ? Number(raw)
            : 0;
      return specificity > best.specificity ||
        (specificity === best.specificity &&
          q > best.q)
        ? { specificity, q }
        : best;
    },
    { specificity: -1, q: 0 },
  ).q;

const replyFormat = (
  accept: string,
  preferSse: boolean,
): Option<ReplyFormat> => {
  const json = acceptQuality(accept, jsonMedia);
  const sse = acceptQuality(accept, sseMedia);
  return json <= 0 && sse <= 0
    ? none()
    : some(
        sse > json || (sse === json && preferSse)
          ? "sse"
          : "json",
      );
};

const validOrigin = (
  origin: string,
  origins: ReadonlyArray<string>,
): boolean => {
  const parsed = tryCatch(
    (value: string) => new URL(value),
  )(origin);
  return (
    !isErr(parsed) &&
    ["http:", "https:"].includes(
      parsed.content.protocol,
    ) &&
    parsed.content.origin === origin &&
    origins.includes(origin)
  );
};

const readBody = async (
  request: Request,
  limit: number,
): Promise<Result<string, number>> => {
  const length = request.headers.get(
    "content-length",
  );
  if (length !== null && Number(length) > limit) {
    await request.body
      ?.cancel()
      .catch(() => undefined);
    return err(413);
  }
  if (request.body === null) return ok("");
  const reader = request.body.getReader();
  const cancel = () =>
    reader.cancel().catch(() => undefined);
  const stop = () => {
    void cancel();
  };
  request.signal.addEventListener("abort", stop, {
    once: true,
  });
  if (request.signal.aborted) stop();
  const decoder = new TextDecoder("utf-8", {
    fatal: true,
    ignoreBOM: true,
  });
  // Bound bytes before decoding. The reader owns the stream until the final chunk.
  let bytes = 0;
  const chunks: string[] = [];
  const read = await tryCatch(
    async (): Promise<Result<string, number>> => {
      while (true) {
        const part = await reader.read();
        if (part.done)
          return ok(
            chunks.join("") + decoder.decode(),
          );
        bytes += part.value.byteLength;
        if (bytes > limit) return err(413);
        chunks.push(
          decoder.decode(part.value, {
            stream: true,
          }),
        );
      }
    },
  )(undefined);
  const result = isErr(read)
    ? err(400)
    : read.content;
  request.signal.removeEventListener(
    "abort",
    stop,
  );
  if (isErr(result)) await cancel();
  reader.releaseLock();
  return request.signal.aborted
    ? err(400)
    : result;
};

const responseHeaders = (
  format: ReplyFormat,
  session: Option<string>,
): Record<string, string> => ({
  "Content-Type":
    format === "json" ? jsonMedia : sseMedia,
  "Cache-Control": "no-store",
  Vary: "Accept",
  ...(format === "sse"
    ? { "X-Accel-Buffering": "no" }
    : {}),
  ...(isSome(session)
    ? { [sessionHeader]: session.content }
    : {}),
});

const encodeReply = (
  reply: Reply,
  version: ProtocolVersion,
  limit: number,
): Result<string, string> => {
  const era = rpcWireEra(version);
  const frame = serializeFrame(reply, era);
  if (
    !isErr(frame) &&
    encoder.encode(frame.content).byteLength <=
      limit
  )
    return ok(frame.content);
  const id =
    reply.__tag === "RpcSuccess"
      ? some(reply.content.id)
      : reply.content.id;
  const failure = serializeFrame(
    rpcFailure(id, internalError()),
    era,
  );
  return err(
    isErr(failure) ? "" : failure.content,
  );
};

const finiteResponse = (
  reply: Reply,
  version: ProtocolVersion,
  status: number,
  format: ReplyFormat,
  limit: number,
  session: Option<string> = none(),
): Response => {
  const frame = encodeReply(
    reply,
    version,
    limit,
  );
  const body =
    format === "sse"
      ? encodeSseEvent(frame.content)
      : frame.content;
  return new Response(body, {
    status: isErr(frame) ? 500 : status,
    headers: responseHeaders(
      format,
      isErr(frame) ? none() : session,
    ),
  });
};

const streamResponse = (
  request: Request,
  abort: AbortController,
  version: ProtocolVersion,
  limit: number,
  session: Option<string>,
  execute: () => Promise<Reply>,
): Response => {
  // Modern SSE disconnects cancel the request. Legacy work may complete
  // after its response stream closes.
  let disconnected = false;
  const disconnect = () => {
    disconnected = true;
    if (version === MODERN_VERSION) abort.abort();
  };
  let detach = () => {};

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const stop = () => {
        disconnect();
        controller.close();
      };
      request.signal.addEventListener(
        "abort",
        stop,
        { once: true },
      );
      detach = () =>
        request.signal.removeEventListener(
          "abort",
          stop,
        );
      if (request.signal.aborted) {
        detach();
        stop();
        return;
      }
      return execute().then((reply) => {
        detach();
        if (disconnected) return;
        const frame = encodeReply(
          reply,
          version,
          limit,
        );
        controller.enqueue(
          encodeSseEvent(frame.content),
        );
        controller.close();
      });
    },
    cancel() {
      detach();
      disconnect();
    },
  });
  return new Response(body, {
    headers: responseHeaders("sse", session),
  });
};

const replyStatus = (reply: Reply): number =>
  reply.__tag === "RpcFailure"
    ? httpStatus(reply.content.error.code)
    : 200;

const interactiveResponse = (
  request: Request,
  abort: AbortController,
  version: ProtocolVersion,
  limit: number,
  session: Option<string>,
  fallback: ReplyFormat,
  execute: (
    notify: NotificationSink,
  ) => Promise<Reply>,
): Promise<Response> => {
  const channel = new TransformStream<
    Uint8Array,
    Uint8Array
  >();
  const writer = channel.writable.getWriter();
  let ready = (_response: Response) => {};
  const response = new Promise<Response>(
    (resolve) => {
      ready = resolve;
    },
  );
  // Delay headers until a notification or reply so RPC errors can still set HTTP status.
  let started = false;
  let ended = false;
  let completed = false;
  let pending = 0;
  const stop = () => {
    if (ended) return;
    ended = true;
    if (version === MODERN_VERSION && !completed)
      abort.abort();
    request.signal.removeEventListener(
      "abort",
      stop,
    );
    if (!started) ready(empty(400));
    void writer.abort().catch(() => {});
  };
  request.signal.addEventListener("abort", stop, {
    once: true,
  });
  void writer.closed.catch(stop);
  const notify = async (
    notice: RpcNotification,
  ): Promise<boolean> => {
    if (ended || pending >= 4) return false;
    const frame = serializeFrame(
      notice,
      rpcWireEra(version),
    );
    if (
      isErr(frame) ||
      encoder.encode(frame.content).byteLength >
        limit
    )
      return false;
    if (!started) {
      started = true;
      ready(
        new Response(channel.readable, {
          headers: responseHeaders(
            "sse",
            session,
          ),
        }),
      );
    }
    pending++;
    return writer
      .write(encodeSseEvent(frame.content))
      .then(
        () => true,
        () => false,
      )
      .finally(() => {
        pending--;
      });
  };
  if (request.signal.aborted) stop();
  const run = async () => {
    if (ended) return;
    const reply = await execute(notify);
    if (ended) return;
    completed = true;
    if (!started) {
      ended = true;
      ready(
        finiteResponse(
          reply,
          version,
          replyStatus(reply),
          fallback,
          limit,
          session,
        ),
      );
      await writer.close();
    } else {
      await writer.write(
        encodeSseEvent(
          encodeReply(reply, version, limit)
            .content,
        ),
      );
      await writer.close();
      ended = true;
    }
  };
  void run()
    .catch(stop)
    .finally(() =>
      request.signal.removeEventListener(
        "abort",
        stop,
      ),
    );
  return response;
};

type SessionAdmission = Result<
  Option<string>,
  number
>;
const checkSession = async (
  request: Request,
  { message, version }: HttpMessage,
  principal: Option<string>,
  store: LegacySessions,
): Promise<SessionAdmission> => {
  if (version === MODERN_VERSION)
    return ok(none());
  const url = new URL(request.url);
  const binding: LegacySessionBinding = {
    endpoint: url.origin + url.pathname,
    principal,
    version,
  };
  if (
    message.__tag === "RpcCall" &&
    message.content.method === "initialize"
  ) {
    if (request.headers.has(sessionHeader))
      return err(400);
    const created = await store.create(binding);
    return isSome(created) &&
      /^[\x21-\x7e]{1,256}$/.test(
        created.content,
      ) &&
      !created.content.includes(",")
      ? ok(created)
      : err(503);
  }
  const id = request.headers.get(sessionHeader);
  if (id === null) return err(400);
  const phase = await store.lookup(id, binding);
  if (!isSome(phase)) return err(404);
  if (
    message.__tag === "RpcNotification" &&
    initializedNotice(message)
  )
    return (await store.initialize(id, binding))
      ? ok(none())
      : err(404);
  return phase.content === "ready" ||
    message.content.method === "ping"
    ? ok(none())
    : err(409);
};

const acceptNotification = ({
  version,
  message,
}: HttpMessage): boolean =>
  version !== MODERN_VERSION &&
  message.__tag === "RpcNotification" &&
  (message.content.method ===
  "notifications/initialized"
    ? initializedNotice(message)
    : message.content.method.startsWith(
        "notifications/",
      ));

const handlePost = async (
  server: McpServer,
  options: McpFetchOptions,
  request: Request,
  principal: Option<string>,
): Promise<Response> => {
  const format = replyFormat(
    request.headers.get("accept") ?? "",
    options.preferSse === true,
  );
  if (!isSome(format)) return empty(406);
  if (
    mediaType(
      request.headers.get("content-type") ?? "",
    ) !== jsonMedia
  )
    return empty(415);
  const limit =
    options.maxResponseBytes ?? defaultLimit;
  const body = await readBody(
    request,
    options.maxRequestBytes ?? defaultLimit,
  );
  if (isErr(body)) {
    if (
      body.content !== 400 ||
      request.signal.aborted
    )
      return empty(body.content);
    const offered = request.headers.get(
      "MCP-Protocol-Version",
    );
    const version = isProtocolVersion(offered)
      ? offered
      : MODERN_VERSION;
    return finiteResponse(
      rpcFailure(
        none(),
        wireError(
          PARSE_ERROR,
          "Invalid UTF-8 or unreadable request body",
        ),
      ),
      version,
      400,
      format.content,
      limit,
    );
  }
  const headers = Array.from(
    request.headers.entries(),
  );
  const prepared = prepareHttpMessage(
    headers,
    readServerMessage(body.content),
  );
  if (isErr(prepared)) {
    const { reply, version, status } =
      prepared.content;
    return finiteResponse(
      reply,
      version,
      status,
      format.content,
      limit,
    );
  }
  const { version, message } = prepared.content;
  if (request.signal.aborted) return empty(400);
  const session = options.legacySessions
    ? await checkSession(
        request,
        prepared.content,
        principal,
        options.legacySessions,
      )
    : ok(none());
  if (isErr(session))
    return session.content === 409 &&
      message.__tag === "RpcCall"
      ? finiteResponse(
          rpcFailure(
            requestId(message),
            wireError(
              LEGACY_RESOURCE_NOT_FOUND,
              "Server not initialized",
            ),
          ),
          version,
          400,
          format.content,
          limit,
        )
      : empty(session.content);
  if (message.__tag === "RpcNotification")
    return empty(
      acceptNotification(prepared.content)
        ? 202
        : 400,
    );
  if (request.signal.aborted) return empty(400);

  const method = message.content.method;
  const isListen =
    version === MODERN_VERSION &&
    method === "subscriptions/listen" &&
    server.subscriptions !== undefined;
  const acceptsSse =
    acceptQuality(
      request.headers.get("accept") ?? "",
      sseMedia,
    ) > 0;
  if (isListen && !acceptsSse) return empty(406);
  const settings = notificationSettings(
    version,
    getOr<JsonObject>({})(versionParams(message)),
    server.requestNotifications,
  );
  const notifications =
    canContinue(method) &&
    (isSome(settings.progressToken) ||
      isSome(settings.logLevel));
  const interactive =
    acceptsSse &&
    (isListen ||
      notifications ||
      (format.content === "sse" &&
        version === MODERN_VERSION &&
        canContinue(method) &&
        server.stateSealer !== undefined));
  const requestAbort = new AbortController();
  // Planning does not send frames. Once the stream starts this sink uses its writer.
  let send: NotificationSink = async () => false;
  const abort =
    format.content === "sse" || interactive
      ? some(requestAbort)
      : none();
  const signal = isSome(abort)
    ? abort.content.signal
    : version === MODERN_VERSION
      ? request.signal
      : new AbortController().signal;
  const plan = planRequest(
    server,
    version,
    message,
    {
      principal,
      headers,
      signal,
      ...(interactive
        ? {
            notify: (notice: RpcNotification) =>
              send(notice),
          }
        : {}),
    },
  );
  if (isErr(plan)) {
    const status =
      options.legacySessions &&
      version !== MODERN_VERSION &&
      plan.content.code === METHOD_NOT_FOUND
        ? 200
        : httpStatus(plan.content.code);
    return finiteResponse(
      finishRequest(
        server,
        version,
        message,
        plan,
      ),
      version,
      status,
      format.content,
      limit,
    );
  }
  if (interactive && isSome(abort))
    return interactiveResponse(
      request,
      abort.content,
      version,
      limit,
      session.content,
      isListen ? "sse" : format.content,
      (notify) => {
        send = notify;
        return executeAsync(
          server,
          version,
          message,
          plan,
        );
      },
    );
  if (isSome(abort))
    return streamResponse(
      request,
      abort.content,
      version,
      limit,
      session.content,
      () =>
        executeAsync(
          server,
          version,
          message,
          plan,
        ),
    );
  const reply = await executeAsync(
    server,
    version,
    message,
    plan,
  );
  return finiteResponse(
    reply,
    version,
    replyStatus(reply),
    "json",
    limit,
    session.content,
  );
};

export const toMcpFetch =
  (
    server: McpServer,
    options: McpFetchOptions = {},
  ) =>
  async (request: Request): Promise<Response> => {
    const origin = request.headers.get("origin");
    if (
      origin !== null &&
      !validOrigin(
        origin,
        options.allowedOrigins ?? [],
      )
    )
      return empty(403);
    if (options.protectedResource !== undefined) {
      const metadata =
        protectedResourceMetadataRoute(
          options.protectedResource,
        )(request);
      if (isSome(metadata))
        return metadata.content;
    }
    if (request.method !== "POST")
      return empty(405, { Allow: "POST" });
    const serve = await tryCatch(async () => {
      const auth = options.authenticate
        ? await options.authenticate(request)
        : ok(none());
      return isErr(auth)
        ? empty(
            auth.content.status,
            auth.content.headers,
          )
        : handlePost(
            server,
            options,
            request,
            auth.content,
          );
    })(undefined);
    return isErr(serve)
      ? empty(500)
      : serve.content;
  };
