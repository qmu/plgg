import {
  type Option,
  err,
  isErr,
  isSome,
  none,
  ok,
  some,
} from "plgg";
import {
  type ClientOptions,
  type ClientError,
  type ClientTransport,
  type ExchangeOptions,
  type ClientMessage,
  type ClientResult,
  type TransportReply,
  requestCancelled,
} from "plgg-mcp/domain/model/Client";
import { type RpcNotification } from "plgg-mcp/domain/model/RpcMessage";
import { type McpServer } from "plgg-mcp/domain/model/Server";
import {
  executeAsync,
  planRequest,
} from "plgg-mcp/domain/usecase/serverDispatch";
import { connect } from "plgg-mcp/domain/usecase/connect";

export const inProcessTransport = (
  server: McpServer,
): ClientTransport => {
  const exchange = async (
    message: ClientMessage,
    options: ExchangeOptions,
  ): ClientResult<TransportReply> => {
    if (options.signal.aborted)
      return err(requestCancelled());
    if (message.__tag === "RpcNotification")
      return ok({ reply: none() });
    const observe = options.observeSubscription;
    const state: {
      failure: Option<ClientError>;
    } = { failure: none() };
    const plan = planRequest(
      server,
      options.version,
      message,
      {
        signal: options.signal,
        principal: none(),
        ...(observe === undefined
          ? {}
          : {
              notify: async (
                notification: RpcNotification,
              ) => {
                const result = observe(
                  notification,
                  message.content.id,
                );
                if (isErr(result))
                  state.failure = some(
                    result.content,
                  );
                return !isErr(result);
              },
            }),
      },
    );
    const reply = await executeAsync(
      server,
      options.version,
      message,
      plan,
    );
    return isSome(state.failure)
      ? err(state.failure.content)
      : ok({ reply: some(reply) });
  };
  return {
    prepare: async () =>
      ok({ cacheIdentity: 0, exchange }),
    close: async () => {},
  };
};

export const connectInProcess = (
  server: McpServer,
  options: ClientOptions = {},
) => connect(inProcessTransport(server), options);
