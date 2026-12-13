import {
  type JsonObject,
  type JsonValue,
} from "plgg-mcp/domain/model/Json";
import { type LogLevel } from "plgg-mcp/domain/model/Meta";
import { type RpcNotification } from "plgg-mcp/domain/model/RpcMessage";
import { type CallContext } from "plgg-mcp/domain/model/Server";

export type Progress = Readonly<{
  progress: number;
  total?: number;
  message?: string;
}>;
export type ReportProgress = (
  value: Progress,
) => Promise<void>;
export type ReportLog = (
  level: LogLevel,
  data: JsonValue,
  logger?: string,
) => Promise<void>;

export type RequestNotifications = Readonly<{
  progress?: boolean;
  logging?: boolean;
}>;

export type NotificationSink = (
  notification: RpcNotification,
) => Promise<boolean>;

export type SubscriptionFilter = JsonObject &
  Readonly<{
    toolsListChanged?: boolean;
    promptsListChanged?: boolean;
    resourcesListChanged?: boolean;
    resourceSubscriptions?: ReadonlyArray<string>;
  }>;
export type SubscriptionEvent =
  | Readonly<{
      method:
        | "notifications/tools/list_changed"
        | "notifications/prompts/list_changed"
        | "notifications/resources/list_changed";
    }>
  | Readonly<{
      method: "notifications/resources/updated";
      uri: string;
    }>;

export type Subscriptions = Readonly<{
  toolsListChanged?: boolean;
  promptsListChanged?: boolean;
  resourcesListChanged?: boolean;
  resourceUpdates?: boolean;
  /** Called on admission and before each event. The request signal cancels the source. */
  authorize?: (
    event: SubscriptionEvent,
    context: CallContext,
  ) => boolean;
  subscribe: (
    filter: SubscriptionFilter,
    context: CallContext,
  ) => AsyncIterable<SubscriptionEvent>;
}>;
