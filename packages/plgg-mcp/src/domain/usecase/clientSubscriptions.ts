import {
  type Option,
  box,
  err,
  isErr,
  isSome,
  none,
  ok,
  some,
  tryCatch,
} from "plgg";
import {
  type ClientResult,
  type McpClient,
  type RequestOptions,
  type SubscriptionObserver,
  invalidPayload,
} from "plgg-mcp/domain/model/Client";
import {
  type JsonObject,
  isJsonObject,
} from "plgg-mcp/domain/model/Json";
import { SUBSCRIPTION_ID_META } from "plgg-mcp/domain/model/Meta";
import { MODERN_VERSION } from "plgg-mcp/domain/model/ProtocolVersion";
import { type RpcId } from "plgg-mcp/Rpc/model/RpcMessage";
import { isRpcId } from "plgg-mcp/domain/model/RpcMessage";
import {
  type SubscriptionEvent,
  type SubscriptionFilter,
} from "plgg-mcp/domain/model/ServerStreams";
import { asSubscriptionFilter } from "plgg-mcp/domain/usecase/serverStreams";

export type ListenSubscriptionsOptions =
  RequestOptions &
    Readonly<{
      onAcknowledged?: (
        filter: SubscriptionFilter,
      ) => void;
      onEvent: (event: SubscriptionEvent) => void;
    }>;

export const readSubscriptionId = (
  params: JsonObject,
): Option<RpcId> => {
  const meta = params._meta;
  const id =
    meta !== undefined && isJsonObject(meta)
      ? meta[SUBSCRIPTION_ID_META]
      : undefined;
  return isRpcId(id) ? some(id) : none();
};

const allows = (
  filter: SubscriptionFilter,
  event: SubscriptionEvent,
): boolean => {
  switch (event.method) {
    case "notifications/tools/list_changed":
      return filter.toolsListChanged === true;
    case "notifications/prompts/list_changed":
      return filter.promptsListChanged === true;
    case "notifications/resources/list_changed":
      return filter.resourcesListChanged === true;
    case "notifications/resources/updated":
      return (
        filter.resourceSubscriptions?.includes(
          event.uri,
        ) === true
      );
  }
};

const isSubset = (
  accepted: SubscriptionFilter,
  requested: SubscriptionFilter,
): boolean =>
  (!accepted.toolsListChanged ||
    requested.toolsListChanged === true) &&
  (!accepted.promptsListChanged ||
    requested.promptsListChanged === true) &&
  (!accepted.resourcesListChanged ||
    requested.resourcesListChanged === true) &&
  (accepted.resourceSubscriptions ?? []).every(
    (uri) =>
      requested.resourceSubscriptions?.includes(
        uri,
      ) === true,
  );

const asEvent = (
  method: string,
  params: JsonObject,
): Option<SubscriptionEvent> => {
  switch (method) {
    case "notifications/tools/list_changed":
    case "notifications/prompts/list_changed":
    case "notifications/resources/list_changed":
      return some({ method });
    case "notifications/resources/updated":
      return typeof params.uri === "string"
        ? some({ method, uri: params.uri })
        : none();
    default:
      return none();
  }
};

/** Observe a modern subscription until graceful completion or the request signal aborts. */
export const listenSubscriptions =
  (
    filter: SubscriptionFilter,
    options: ListenSubscriptionsOptions,
  ) =>
  (
    client: McpClient,
  ): ClientResult<SubscriptionFilter> =>
    client.run(options, async (signal) => {
      if (client.peer.version !== MODERN_VERSION)
        return err(
          box("UnsupportedCapability")(
            "subscriptions/listen",
          ),
        );
      const requested =
        asSubscriptionFilter(filter);
      if (isErr(requested))
        return err(
          invalidPayload(
            requested.content.message,
          ),
        );
      // Each request owns its acknowledgment and validates the filter before delivering events.
      let accepted: Option<
        Readonly<{
          id: RpcId;
          filter: SubscriptionFilter;
        }>
      > = none();
      const observe: SubscriptionObserver = (
        { content: { method, params } },
        id,
      ) => {
        if (!isSome(params))
          return err(
            invalidPayload(
              "Subscription notification is missing params",
            ),
          );
        const key = readSubscriptionId(
          params.content,
        );
        if (!isSome(key) || key.content !== id)
          return err(
            invalidPayload(
              "Mismatched subscription ID",
            ),
          );
        if (
          method ===
          "notifications/subscriptions/acknowledged"
        ) {
          const actual = asSubscriptionFilter(
            params.content.notifications,
          );
          if (
            isSome(accepted) ||
            isErr(actual) ||
            !isSubset(
              actual.content,
              requested.content,
            )
          )
            return err(
              invalidPayload(
                "Invalid subscription acknowledgment",
              ),
            );
          accepted = some({
            id,
            filter: actual.content,
          });
          return tryCatch(
            () =>
              options.onAcknowledged?.(
                actual.content,
              ),
            () =>
              invalidPayload(
                "Subscription acknowledgment callback failed",
              ),
          )(undefined);
        }
        const event = asEvent(
          method,
          params.content,
        );
        if (
          !isSome(accepted) ||
          !isSome(event) ||
          !allows(
            accepted.content.filter,
            event.content,
          )
        )
          return err(
            invalidPayload(
              "Unexpected subscription notification",
            ),
          );
        return tryCatch(
          () => options.onEvent(event.content),
          () =>
            invalidPayload(
              "Subscription event callback failed",
            ),
        )(undefined);
      };
      return client.request(
        {
          method: "subscriptions/listen",
          params: {
            notifications: requested.content,
          },
          options,
          observeSubscription: observe,
        },
        signal,
        (reply) => {
          const id = readSubscriptionId(reply);
          return isSome(accepted) &&
            isSome(id) &&
            accepted.content.id === id.content
            ? ok(accepted.content.filter)
            : err(
                invalidPayload(
                  "Subscription completed without a matching acknowledgment",
                ),
              );
        },
      );
    });
