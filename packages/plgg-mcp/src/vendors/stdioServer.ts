import {
  type Readable,
  type Writable,
} from "node:stream";
import {
  type Option,
  type Result,
  err,
  isErr,
  isSome,
  none,
  some,
  tryCatch,
} from "plgg";
import {
  type ToolRegistry,
  type ServerInfo,
  type ResourceRegistry,
} from "plgg-mcp/Mcp/model/Tool";
import { legacyServer } from "plgg-mcp/Mcp/usecase/dispatchMcp";
import {
  type RpcId,
  INVALID_REQUEST,
  PARSE_ERROR,
} from "plgg-mcp/Rpc/model/RpcMessage";
import { LEGACY_RESOURCE_NOT_FOUND } from "plgg-mcp/domain/model/McpError";
import {
  type RpcFailure,
  type RpcSuccess,
  type RpcWireError,
  rpcFailure,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  type LegacyVersion,
  type ProtocolVersion,
  MODERN_VERSION,
  rpcWireEra,
} from "plgg-mcp/domain/model/ProtocolVersion";
import { type McpServer } from "plgg-mcp/domain/model/Server";
import { serializeFrame } from "plgg-mcp/domain/usecase/serializeFrame";
import {
  executeAsync,
  planRequest,
} from "plgg-mcp/domain/usecase/serverDispatch";
import {
  DEFAULT_LEGACY_VERSION,
  cancellationId,
  initializedNotice,
  readServerMessage,
  requestId,
  stdioVersion,
} from "plgg-mcp/domain/usecase/serverRequest";

export type StdioOptions = Readonly<{
  input?: Readable;
  output?: Writable;
  maxLineBytes?: number;
  maxInFlight?: number;
}>;

type LegacyLifecycle = Option<
  Readonly<{
    version: LegacyVersion;
    ready: boolean;
  }>
>;

const messages = async function* (
  input: Readable,
  maxLineBytes: number,
): AsyncGenerator<Result<string, RpcWireError>> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder("utf-8", {
    fatal: true,
    ignoreBOM: true,
  });
  const decode = tryCatch(
    (bytes: Uint8Array) => decoder.decode(bytes),
    () => wireError(PARSE_ERROR, "Invalid UTF-8"),
  );
  // Keep a bounded byte buffer. An oversized line is discarded through its
  // delimiter, and a partial line at EOF is never executed.
  const buffer = new Uint8Array(maxLineBytes);
  let length = 0;
  let oversized = false;
  for await (const raw of input) {
    const value: unknown = raw;
    const bytes =
      typeof value === "string"
        ? encoder.encode(value)
        : value;
    if (!(bytes instanceof Uint8Array)) continue;
    for (const byte of bytes) {
      if (byte === 10) {
        const end =
          buffer[length - 1] === 13
            ? length - 1
            : length;
        yield oversized
          ? err(
              wireError(
                PARSE_ERROR,
                "Stdio line exceeds the size limit",
              ),
            )
          : decode(buffer.subarray(0, end));
        length = 0;
        oversized = false;
      } else if (length < buffer.length) {
        buffer[length] = byte;
        length += 1;
      } else {
        oversized = true;
      }
    }
  }
};

const positiveLimit = (
  value: number,
  fallback: number,
): number =>
  Number.isSafeInteger(value) && value > 0
    ? value
    : fallback;

/** Serve one connection until its input closes. Output is owned by the caller. */
export const serveStdio = async (
  server: McpServer,
  {
    input = process.stdin,
    output = process.stdout,
    maxLineBytes = 1_048_576,
    maxInFlight = 128,
  }: StdioOptions = {},
): Promise<void> => {
  const live = new Map<RpcId, AbortController>();
  let legacy: LegacyLifecycle = none();
  let writes = Promise.resolve();
  let closed = false;
  const shutdown = () => {
    closed = true;
    live.forEach((controller) =>
      controller.abort(),
    );
    live.clear();
  };
  const write = (
    reply: RpcSuccess | RpcFailure,
    version: ProtocolVersion,
    signal: Option<AbortSignal> = none(),
  ): Promise<void> => {
    const frame = serializeFrame(
      reply,
      rpcWireEra(version),
    );
    if (isErr(frame)) return Promise.resolve();
    // Only one write may be active, and its callback observes backpressure.
    writes = writes.then(async () => {
      if (
        closed ||
        output.destroyed ||
        (isSome(signal) && signal.content.aborted)
      )
        return;
      const written = await tryCatch(
        async () =>
          new Promise<void>((resolve) =>
            output.write(
              frame.content + "\n",
              (error) => {
                if (error) shutdown();
                resolve();
              },
            ),
          ),
      )(undefined);
      if (isErr(written)) shutdown();
    });
    return writes;
  };
  const reject = (
    id: Option<RpcId>,
    error: RpcWireError,
    version: ProtocolVersion,
  ) => write(rpcFailure(id, error), version);
  const onOutputError = () => {
    shutdown();
    input.destroy();
  };
  output.on("error", onOutputError);

  // The reader owns lifecycle transitions. Handler completion runs separately
  // so another line can cancel it or initiate an independent request.
  const read = await tryCatch(async () => {
    for await (const line of messages(
      input,
      positiveLimit(maxLineBytes, 1_048_576),
    )) {
      if (closed) break;
      const legacyVersion = isSome(legacy)
        ? legacy.content.version
        : DEFAULT_LEGACY_VERSION;
      if (isErr(line)) {
        await reject(
          none(),
          line.content,
          legacyVersion,
        );
        continue;
      }
      const decoded = readServerMessage(
        line.content,
      );
      if (isErr(decoded)) {
        await reject(
          decoded.content.id,
          decoded.content,
          legacyVersion,
        );
        continue;
      }
      const message = decoded.content;
      const { method } = message.content;
      if (message.__tag === "RpcNotification") {
        if (
          initializedNotice(message) &&
          isSome(legacy)
        )
          legacy = some({
            ...legacy.content,
            ready: true,
          });
        const target = cancellationId(message);
        if (isSome(target))
          live.get(target.content)?.abort();
        continue;
      }

      const version = stdioVersion(
        legacyVersion,
        message,
      );
      if (isErr(version)) {
        await reject(
          requestId(message),
          version.content,
          method === "initialize"
            ? legacyVersion
            : MODERN_VERSION,
        );
        continue;
      }
      const { id } = message.content;
      if (
        live.has(id) ||
        live.size >=
          positiveLimit(maxInFlight, 128)
      ) {
        await reject(
          none(),
          wireError(
            INVALID_REQUEST,
            "Duplicate request ID or too many in-flight requests",
          ),
          version.content,
        );
        continue;
      }
      if (version.content !== MODERN_VERSION) {
        if (
          method === "initialize" &&
          isSome(legacy)
        ) {
          await reject(
            some(id),
            wireError(
              INVALID_REQUEST,
              "Server already initialized",
            ),
            version.content,
          );
          continue;
        }
        if (
          method !== "initialize" &&
          method !== "ping" &&
          (!isSome(legacy) ||
            !legacy.content.ready)
        ) {
          await reject(
            some(id),
            wireError(
              LEGACY_RESOURCE_NOT_FOUND,
              "Server not initialized",
            ),
            version.content,
          );
          continue;
        }
      }
      const controller = new AbortController();
      const plan = planRequest(
        server,
        version.content,
        message,
        {
          principal: none(),
          signal: controller.signal,
        },
      );
      if (
        method === "initialize" &&
        version.content !== MODERN_VERSION &&
        !isErr(plan)
      )
        legacy = some({
          version: version.content,
          ready: false,
        });

      live.set(id, controller);
      const finish = executeAsync(
        server,
        version.content,
        message,
        plan,
      );
      if (method === "initialize") {
        await finish.then((reply) =>
          write(reply, version.content),
        );
        live.delete(id);
      } else {
        void finish
          .then((reply) =>
            write(
              reply,
              version.content,
              some(controller.signal),
            ),
          )
          .finally(() => live.delete(id));
      }
    }
  })(undefined);
  if (isErr(read)) shutdown();
  // Flush queued replies before treating EOF as cancellation of unfinished work.
  await writes;
  shutdown();
  await writes;
  output.off("error", onOutputError);
};

export const runStdioServer = (
  tools: ToolRegistry,
  serverInfo: ServerInfo,
  resources: ResourceRegistry = [],
): void => {
  void serveStdio(
    legacyServer(tools, serverInfo, resources),
  );
};
