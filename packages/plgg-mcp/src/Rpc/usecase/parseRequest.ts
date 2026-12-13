import {
  type Result,
  chainResult,
  err,
  getOr,
  mapErr,
  match,
  none,
  ok,
  pipe,
  some,
} from "plgg";
import {
  type RpcRequest,
  type RpcError,
  INVALID_REQUEST,
  rpcError,
} from "plgg-mcp/Rpc/model/RpcMessage";
import { type JsonObject } from "plgg-mcp/domain/model/Json";
import {
  type RpcMessage,
  rpcCall$,
  rpcNotification$,
  rpcSuccess$,
  wireError,
  rpcFailure$,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  type RpcFrameError,
  parseFrame,
} from "plgg-mcp/domain/usecase/parseFrame";

type ParsedRequest = Result<
  RpcRequest,
  RpcFrameError
>;

const notRequest = (): ParsedRequest =>
  err({
    ...wireError(
      INVALID_REQUEST,
      "Expected a JSON-RPC request or notification",
    ),
    id: none(),
  });

const toRequest = (
  message: RpcMessage,
): ParsedRequest =>
  match(message)(
    [
      rpcCall$(),
      ({ content }): ParsedRequest =>
        ok({
          method: content.method,
          id: some(content.id),
          params: getOr<JsonObject | undefined>(
            undefined,
          )(content.params),
        }),
    ],
    [
      rpcNotification$(),
      ({ content }): ParsedRequest =>
        ok({
          method: content.method,
          id: none(),
          params: getOr<JsonObject | undefined>(
            undefined,
          )(content.params),
        }),
    ],
    [rpcSuccess$(), notRequest],
    [rpcFailure$(), notRequest],
  );

export const parseRequestFrame = (
  frame: string,
): ParsedRequest =>
  pipe(parseFrame(frame), chainResult(toRequest));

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
