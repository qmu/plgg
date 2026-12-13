import { err, none, ok, some } from "plgg";
import {
  type ClientOptions,
  type ClientTransport,
  type ExchangeOptions,
  type ClientMessage,
  type ClientResult,
  type TransportReply,
  requestCancelled,
} from "plgg-mcp/domain/model/Client";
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
  ): ClientResult<TransportReply> =>
    options.signal.aborted
      ? err(requestCancelled())
      : message.__tag === "RpcNotification"
        ? ok({ reply: none() })
        : ok({
            reply: some(
              await executeAsync(
                server,
                options.version,
                message,
                planRequest(
                  server,
                  options.version,
                  message,
                  {
                    signal: options.signal,
                    principal: none(),
                  },
                ),
              ),
            ),
          });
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
