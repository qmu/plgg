import { spawn } from "node:child_process";
import {
  type Result,
  err,
  isErr,
  isSome,
  match,
  none,
  ok,
  some,
  tryCatch,
} from "plgg";
import { type RpcId } from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type ClientError,
  type ClientMessage,
  type ClientOptions,
  type ClientReply,
  type ClientResult,
  type ClientTransport,
  type ExchangeOptions,
  type TransportReply,
  clientClosed,
  invalidPayload,
  requestCancelled,
  transportFailure,
} from "plgg-mcp/domain/model/Client";
import {
  type ProtocolVersion,
  MODERN_VERSION,
  rpcWireEra,
} from "plgg-mcp/domain/model/ProtocolVersion";
import {
  type RpcCall,
  type RpcMessage,
  type RpcFailure,
  type RpcNotification,
  type RpcSuccess,
  rpcCall$,
  rpcFailure$,
  rpcNotification$,
  rpcSuccess$,
  rpcNotification,
} from "plgg-mcp/domain/model/RpcMessage";
import { readSubscriptionId } from "plgg-mcp/domain/usecase/clientSubscriptions";
import { connect } from "plgg-mcp/domain/usecase/connect";
import { positiveLimit } from "plgg-mcp/domain/usecase/clientTask";
import { parseFrame } from "plgg-mcp/domain/usecase/parseFrame";
import { serializeFrame } from "plgg-mcp/domain/usecase/serializeFrame";
import { stdioLines } from "plgg-mcp/vendors/stdioLines";

export type StdioTransportOptions = Readonly<{
  args?: ReadonlyArray<string>;
  cwd?: string;
  /** Explicit additions to the default system environment allowlist. */
  passEnv?: ReadonlyArray<string>;
  env?: Readonly<Record<string, string>>;
  maxLineBytes?: number;
  maxInFlight?: number;
  shutdownGraceMs?: number;
}>;
export type StdioClientOptions = ClientOptions &
  StdioTransportOptions;

type Pending = Readonly<{
  finish: (
    result: Result<TransportReply, ClientError>,
  ) => void;
  observe?: (notice: RpcNotification) => void;
}>;
type Reverse = (
  request: RpcCall,
) => Promise<ClientReply>;

const defaultEnv = [
  "PATH",
  "HOME",
  "USERPROFILE",
  "HOMEDRIVE",
  "HOMEPATH",
  "TMPDIR",
  "TMP",
  "TEMP",
  "LANG",
  "LC_ALL",
  "SYSTEMROOT",
  "WINDIR",
];

const selectedEnv = (
  pass: ReadonlyArray<string>,
): Record<string, string> =>
  Object.fromEntries(
    [...defaultEnv, ...pass].flatMap((name) => {
      const value = process.env[name];
      return value === undefined
        ? []
        : [[name, value]];
    }),
  );

const waitForExit = async (
  exited: Promise<void>,
  timeoutMs: number,
): Promise<boolean> => {
  // Reaping and its deadline race, so clear the timer after either outcome.
  let timer:
    ReturnType<typeof setTimeout> | undefined;
  const elapsed = new Promise<boolean>(
    (resolve) => {
      timer = setTimeout(
        () => resolve(false),
        timeoutMs,
      );
    },
  );
  return Promise.race([
    exited.then(() => true),
    elapsed,
  ]).finally(() => clearTimeout(timer));
};

export const stdioTransport = (
  command: string,
  {
    args = [],
    cwd,
    passEnv = [],
    env = {},
    maxLineBytes = 1_048_576,
    maxInFlight = 128,
    shutdownGraceMs = 500,
  }: StdioTransportOptions = {},
): Result<ClientTransport, ClientError> => {
  if (
    ![
      maxLineBytes,
      maxInFlight,
      shutdownGraceMs,
    ].every(positiveLimit) ||
    maxLineBytes < 2
  )
    return err(
      invalidPayload("Invalid MCP stdio limits"),
    );
  const detached = process.platform !== "win32";
  const spawned = tryCatch(
    () =>
      spawn(command, args, {
        ...(cwd === undefined ? {} : { cwd }),
        env: { ...selectedEnv(passEnv), ...env },
        shell: false,
        detached,
        stdio: ["pipe", "pipe", "ignore"],
      }),
    () =>
      transportFailure(
        "Could not spawn MCP subprocess",
      ),
  )(undefined);
  if (isErr(spawned)) return spawned;

  // This subprocess owns the pending table, byte reader and cleanup sequence.
  const child = spawned.content;
  const pending = new Map<RpcId, Pending>();
  const reverseActive = new Set<RpcId>();
  let peerVersion: ProtocolVersion =
    MODERN_VERSION;
  let reverse: Reverse | undefined;
  let failure: ClientError | undefined;
  let shutdown: Promise<void> | undefined;
  const exited = new Promise<void>((resolve) =>
    child.once("close", () => resolve()),
  );
  const fail = (error: ClientError) => {
    if (failure !== undefined) return;
    failure = error;
    for (const job of pending.values())
      job.finish(err(error));
  };
  const signalChild = (
    signal: NodeJS.Signals,
  ) => {
    tryCatch(() =>
      detached && child.pid !== undefined
        ? process.kill(-child.pid, signal)
        : child.kill(signal),
    )(undefined);
  };
  const reap = async () => {
    child.stdin.end();
    if (
      await waitForExit(exited, shutdownGraceMs)
    )
      return;
    signalChild("SIGTERM");
    if (
      await waitForExit(exited, shutdownGraceMs)
    )
      return;
    signalChild("SIGKILL");
    await exited;
  };
  const close = () => {
    if (shutdown !== undefined) return shutdown;
    fail(clientClosed());
    shutdown = reap();
    return shutdown;
  };
  const endWith = (error: ClientError) => {
    fail(error);
    void close();
  };
  child.on("error", () =>
    endWith(
      transportFailure("MCP subprocess failed"),
    ),
  );
  child.stdin.on("error", () =>
    endWith(
      transportFailure(
        "MCP subprocess input failed",
      ),
    ),
  );
  child.on("exit", () => {
    // Let stdout deliver the final complete frames before the read loop ends.
    child.stdin.end();
  });

  const encode = (
    message: RpcMessage,
    version: ProtocolVersion,
  ): Result<string, ClientError> => {
    const frame = serializeFrame(
      message,
      rpcWireEra(version),
    );
    if (isErr(frame))
      return err(
        invalidPayload(
          frame.content.content.message,
        ),
      );
    const line = frame.content + "\n";
    return Buffer.byteLength(line) > maxLineBytes
      ? err(
          invalidPayload(
            "Stdio request exceeds the size limit",
          ),
        )
      : ok(line);
  };
  const write = (line: string) => {
    if (
      child.stdin.writableLength +
        Buffer.byteLength(line) >
      maxLineBytes * maxInFlight
    ) {
      endWith(
        transportFailure(
          "MCP subprocess write buffer is full",
        ),
      );
      return;
    }
    const result = tryCatch(
      () =>
        child.stdin.write(line, (error) => {
          if (error)
            endWith(
              transportFailure(
                "MCP subprocess write failed",
              ),
            );
        }),
      () =>
        transportFailure(
          "MCP subprocess write failed",
        ),
    )(undefined);
    if (isErr(result)) endWith(result.content);
  };
  const send = (
    message: RpcMessage,
    version: ProtocolVersion,
  ) => {
    const line = encode(message, version);
    if (isErr(line)) endWith(line.content);
    else if (failure === undefined)
      write(line.content);
  };

  const exchange = (
    message: ClientMessage,
    options: ExchangeOptions,
  ): ClientResult<TransportReply> => {
    if (failure !== undefined)
      return Promise.resolve(err(failure));
    if (options.signal.aborted)
      return Promise.resolve(
        err(requestCancelled()),
      );
    const line = encode(message, options.version);
    if (isErr(line)) return Promise.resolve(line);
    if (
      pending.size >= maxInFlight ||
      child.stdin.writableLength >=
        maxLineBytes * maxInFlight
    )
      return Promise.resolve(
        err(
          transportFailure(
            "Too many pending MCP stdio messages",
          ),
        ),
      );
    peerVersion = options.version;
    if (message.__tag === "RpcNotification") {
      write(line.content);
      return Promise.resolve(
        failure === undefined
          ? ok({ reply: none() })
          : err(failure),
      );
    }
    const { id, method } = message.content;
    if (pending.has(id))
      return Promise.resolve(
        err(
          invalidPayload(
            "Duplicate pending MCP request ID",
          ),
        ),
      );
    return new Promise((resolve) => {
      const finish: Pending["finish"] = (
        result,
      ) => {
        pending.delete(id);
        options.signal.removeEventListener(
          "abort",
          onAbort,
        );
        resolve(result);
      };
      const cancel = (reason: ClientError) => {
        finish(err(reason));
        if (method !== "initialize")
          send(
            rpcNotification(
              "notifications/cancelled",
              some({ requestId: id }),
            ),
            options.version,
          );
      };
      const onAbort = () =>
        cancel(requestCancelled());
      const observer =
        options.observeSubscription;
      pending.set(id, {
        finish,
        ...(observer === undefined
          ? {}
          : {
              observe: (
                notice: RpcNotification,
              ) => {
                const outcome = observer(
                  notice,
                  id,
                );
                if (
                  isErr(outcome) &&
                  pending.has(id)
                )
                  cancel(outcome.content);
              },
            }),
      });
      options.signal.addEventListener(
        "abort",
        onAbort,
        { once: true },
      );
      write(line.content);
    });
  };

  const read = tryCatch(async () => {
    // The reader keeps running while a reverse handler waits for its caller.
    for await (const line of stdioLines(
      child.stdout,
      maxLineBytes - 1,
    )) {
      if (failure !== undefined) return;
      if (isErr(line))
        return endWith(
          invalidPayload(line.content.message),
        );
      const message = parseFrame(line.content);
      if (isErr(message))
        return endWith(
          invalidPayload(message.content.message),
        );
      match(message.content)(
        [
          rpcSuccess$(),
          (frame: RpcSuccess): void => {
            pending
              .get(frame.content.id)
              ?.finish(
                ok({ reply: some(frame) }),
              );
          },
        ],
        [
          rpcFailure$(),
          (frame: RpcFailure): void => {
            const { id } = frame.content;
            if (!isSome(id))
              return endWith(
                invalidPayload(
                  "Stdio reply lacks a request ID",
                ),
              );
            pending
              .get(id.content)
              ?.finish(
                ok({ reply: some(frame) }),
              );
          },
        ],
        [
          rpcCall$(),
          (frame: RpcCall): void => {
            if (
              peerVersion === MODERN_VERSION ||
              reverse === undefined
            )
              return endWith(
                invalidPayload(
                  "Unexpected server request on modern stdio",
                ),
              );
            const { id } = frame.content;
            if (
              reverseActive.has(id) ||
              reverseActive.size >= maxInFlight
            )
              return endWith(
                invalidPayload(
                  "Too many or duplicate MCP reverse requests",
                ),
              );
            reverseActive.add(id);
            const version = peerVersion;
            void reverse(frame)
              .then(
                (reply) => send(reply, version),
                () =>
                  endWith(
                    transportFailure(
                      "MCP reverse request failed",
                    ),
                  ),
              )
              .finally(() =>
                reverseActive.delete(id),
              );
          },
        ],
        [
          rpcNotification$(),
          (frame: RpcNotification): void => {
            const { params } = frame.content;
            const id = isSome(params)
              ? readSubscriptionId(params.content)
              : none();
            if (isSome(id))
              pending
                .get(id.content)
                ?.observe?.(frame);
          },
        ],
      );
      if (failure !== undefined) return;
    }
    endWith(
      transportFailure(
        "MCP subprocess closed its output",
      ),
    );
  })(undefined);
  void read.then((result) => {
    if (isErr(result))
      endWith(
        transportFailure(
          "MCP subprocess output failed",
        ),
      );
  });
  return ok({
    prepare: async () =>
      failure === undefined
        ? ok({ cacheIdentity: 0, exchange })
        : err(failure),
    close,
    listen: (respond) => {
      reverse = respond;
    },
    probeCanTimeout: true,
  });
};

export const connectStdio = async (
  command: string,
  options: StdioClientOptions = {},
) => {
  const transport = stdioTransport(
    command,
    options,
  );
  return isErr(transport)
    ? transport
    : connect(transport.content, options);
};
