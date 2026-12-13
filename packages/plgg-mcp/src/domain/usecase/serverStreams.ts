import { INTERNAL_ERROR } from "plgg-mcp/Rpc/model/RpcMessage";
import { type RpcId } from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type Option,
  type Result,
  err,
  isErr,
  isSome,
  none,
  ok,
  some,
} from "plgg";
import {
  type JsonObject,
  asJsonObject,
  optionalFieldMatches,
} from "plgg-mcp/domain/model/Json";
import {
  PROGRESS_TOKEN_META,
  LOG_LEVEL_META,
  SUBSCRIPTION_ID_META,
  asLogLevel,
  logLevelRank,
} from "plgg-mcp/domain/model/Meta";
import {
  type RpcWireError,
  isRpcId,
  rpcNotification,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import { type CallContext } from "plgg-mcp/domain/model/Server";
import {
  type NotificationSink,
  type ReportProgress,
  type ReportLog,
  type RequestNotifications,
  type SubscriptionEvent,
  type SubscriptionFilter,
  type Subscriptions,
} from "plgg-mcp/domain/model/ServerStreams";
import {
  MODERN_VERSION,
  type ProtocolVersion,
} from "plgg-mcp/domain/model/ProtocolVersion";
import { invalidParams } from "plgg-mcp/domain/usecase/serverRequest";

export const notificationSettings = (
  version: ProtocolVersion,
  meta: JsonObject,
  options: RequestNotifications = {},
) => {
  const rawToken = meta[PROGRESS_TOKEN_META];
  const level = asLogLevel(meta[LOG_LEVEL_META]);
  return {
    progressToken:
      options.progress === true &&
      isRpcId(rawToken)
        ? some(rawToken)
        : none(),
    logLevel:
      options.logging === true &&
      version === MODERN_VERSION &&
      !isErr(level)
        ? some(level.content)
        : none(),
  };
};

export const requestNotifications = (
  version: ProtocolVersion,
  meta: JsonObject,
  options: RequestNotifications | undefined,
  sink: Option<NotificationSink>,
  signal: AbortSignal,
) => {
  const { progressToken, logLevel } =
    notificationSettings(version, meta, options);
  // Each request owns its notification lifetime and monotonic progress counter.
  let active = false;
  let progress = -Infinity;
  const send = (
    method: string,
    params: JsonObject,
  ): Promise<boolean> =>
    active && !signal.aborted && isSome(sink)
      ? sink.content(
          rpcNotification(method, some(params)),
        )
      : Promise.resolve(false);
  const reportProgress: ReportProgress = async ({
    progress: value,
    total,
    message,
  }) => {
    if (
      !active ||
      !isSome(progressToken) ||
      !Number.isFinite(value) ||
      value <= progress ||
      (total !== undefined &&
        (!Number.isFinite(total) ||
          total < value))
    )
      return;
    progress = value;
    await send("notifications/progress", {
      progressToken: progressToken.content,
      progress: value,
      ...(total === undefined ? {} : { total }),
      ...(message === undefined
        ? {}
        : { message }),
    });
  };
  const log: ReportLog = async (
    level,
    data,
    logger,
  ) => {
    if (
      !isSome(logLevel) ||
      logLevelRank(level) <
        logLevelRank(logLevel.content)
    )
      return;
    await send("notifications/message", {
      level,
      data,
      ...(logger === undefined ? {} : { logger }),
    });
  };
  return {
    reportProgress,
    log,
    start: () => {
      active = true;
    },
    close: () => {
      active = false;
    },
  };
};

const isStrings = (
  value: unknown,
): value is ReadonlyArray<string> =>
  Array.isArray(value) &&
  value.every(
    (item: unknown) =>
      typeof item === "string" && item !== "",
  );

export const asSubscriptionFilter = (
  value: unknown,
): Result<SubscriptionFilter, RpcWireError> => {
  const obj = asJsonObject(value);
  if (isErr(obj))
    return err(
      invalidParams(
        "Expected a subscription notifications filter",
      ),
    );
  const f = obj.content;
  return [
    "toolsListChanged",
    "promptsListChanged",
    "resourcesListChanged",
  ].every((key) =>
    optionalFieldMatches(
      f,
      key,
      (flag) => typeof flag === "boolean",
    ),
  ) &&
    optionalFieldMatches(
      f,
      "resourceSubscriptions",
      isStrings,
    )
    ? ok({
        ...(f.toolsListChanged === true
          ? { toolsListChanged: true }
          : {}),
        ...(f.promptsListChanged === true
          ? { promptsListChanged: true }
          : {}),
        ...(f.resourcesListChanged === true
          ? { resourcesListChanged: true }
          : {}),
        ...(isStrings(f.resourceSubscriptions)
          ? {
              resourceSubscriptions: [
                ...new Set(
                  f.resourceSubscriptions,
                ),
              ],
            }
          : {}),
      })
    : err(
        invalidParams(
          "Invalid subscription notifications filter",
        ),
      );
};

export const subscriptionMetadata = (
  id: RpcId,
): JsonObject => ({
  _meta: { [SUBSCRIPTION_ID_META]: id },
});

const eventParams = (
  filter: SubscriptionFilter,
  event: SubscriptionEvent,
): Option<JsonObject> => {
  switch (event.method) {
    case "notifications/tools/list_changed":
      return filter.toolsListChanged === true
        ? some({})
        : none();
    case "notifications/prompts/list_changed":
      return filter.promptsListChanged === true
        ? some({})
        : none();
    case "notifications/resources/list_changed":
      return filter.resourcesListChanged === true
        ? some({})
        : none();
    case "notifications/resources/updated":
      return filter.resourceSubscriptions?.includes(
        event.uri,
      ) === true
        ? some({ uri: event.uri })
        : none();
  }
};

export const listen = async (
  source: Subscriptions,
  context: CallContext,
  requested: SubscriptionFilter,
  id: RpcId,
  sink: NotificationSink,
  allowResource: (uri: string) => boolean,
): Promise<Result<JsonObject, RpcWireError>> => {
  const allowed = (event: SubscriptionEvent) =>
    (event.method !==
      "notifications/resources/updated" ||
      allowResource(event.uri)) &&
    (source.authorize === undefined ||
      source.authorize(event, context));
  const uris =
    source.resourceUpdates === true
      ? (
          requested.resourceSubscriptions ?? []
        ).filter((uri) =>
          allowed({
            method:
              "notifications/resources/updated",
            uri,
          }),
        )
      : [];
  const accepted: SubscriptionFilter = {
    ...(source.toolsListChanged === true &&
    requested.toolsListChanged === true &&
    allowed({
      method: "notifications/tools/list_changed",
    })
      ? { toolsListChanged: true }
      : {}),
    ...(source.promptsListChanged === true &&
    requested.promptsListChanged === true &&
    allowed({
      method:
        "notifications/prompts/list_changed",
    })
      ? { promptsListChanged: true }
      : {}),
    ...(source.resourcesListChanged === true &&
    requested.resourcesListChanged === true &&
    allowed({
      method:
        "notifications/resources/list_changed",
    })
      ? { resourcesListChanged: true }
      : {}),
    ...(uris.length > 0
      ? { resourceSubscriptions: uris }
      : {}),
  };
  const meta = subscriptionMetadata(id);
  const notify = (
    method: string,
    params: JsonObject,
  ) =>
    sink(
      rpcNotification(
        method,
        some({ ...params, ...meta }),
      ),
    );
  const refused = () =>
    context.signal.aborted
      ? ok(meta)
      : err(
          wireError(
            INTERNAL_ERROR,
            "Could not write subscription event",
          ),
        );
  if (
    context.signal.aborted ||
    !(await notify(
      "notifications/subscriptions/acknowledged",
      { notifications: accepted },
    ))
  )
    return refused();
  // Await each write so a slow reader cannot build a subscription queue.
  for await (const event of source.subscribe(
    accepted,
    context,
  )) {
    if (context.signal.aborted) break;
    const params = eventParams(accepted, event);
    if (
      isSome(params) &&
      allowed(event) &&
      !(await notify(
        event.method,
        params.content,
      ))
    )
      return refused();
  }
  return ok(meta);
};
