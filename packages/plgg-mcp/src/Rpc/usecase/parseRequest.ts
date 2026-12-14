import {
  type ServerMessage,
  readServerMessage,
} from "plgg-mcp/domain/usecase/serverRequest";
import {
  type Result,
  mapResult,
  getOr,
  mapErr,
  match,
  none,
  pipe,
  some,
} from "plgg";
import {
  type RpcRequest,
  type RpcError,
  rpcError,
} from "plgg-mcp/Rpc/model/RpcMessage";
import { type JsonObject } from "plgg-mcp/domain/model/Json";
import {
  rpcCall$,
  rpcNotification$,
} from "plgg-mcp/domain/model/RpcMessage";
import { type RpcFrameError } from "plgg-mcp/domain/usecase/parseFrame";

type ParsedRequest = Result<
  RpcRequest,
  RpcFrameError
>;

const toRequest = (
  message: ServerMessage,
): RpcRequest =>
  match(message)(
    [
      rpcCall$(),
      ({ content }): RpcRequest => ({
        method: content.method,
        id: some(content.id),
        params: getOr<JsonObject | undefined>(
          undefined,
        )(content.params),
      }),
    ],
    [
      rpcNotification$(),
      ({ content }): RpcRequest => ({
        method: content.method,
        id: none(),
        params: getOr<JsonObject | undefined>(
          undefined,
        )(content.params),
      }),
    ],
  );

export const parseRequestFrame = (
  frame: string,
): ParsedRequest =>
  pipe(
    readServerMessage(frame),
    mapResult(toRequest),
  );

/** Request-only projection for callers using the original dispatch API. */
export const parseRequest = (
  frame: string,
): Result<RpcRequest, RpcError> =>
  pipe(
    parseRequestFrame(frame),
    mapErr(
      ({ code, message, data }: RpcFrameError) =>
        rpcError(code, message, data),
    ),
  );
