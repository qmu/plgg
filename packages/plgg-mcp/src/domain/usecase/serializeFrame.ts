import {
  type InvalidError,
  type Result,
  chainResult,
  err,
  isSome,
  match,
  ok,
  pipe,
} from "plgg";
import {
  type JsonObject,
  asJsonObject,
  invalidWire,
} from "plgg-mcp/domain/model/Json";
import { type RpcWireEra } from "plgg-mcp/domain/model/ProtocolVersion";
import {
  type RpcMessage,
  type RpcCall,
  type RpcNotification,
  type RpcSuccess,
  type RpcFailure,
  isRpcId,
  rpcCall$,
  rpcNotification$,
  rpcSuccess$,
  rpcFailure$,
} from "plgg-mcp/domain/model/RpcMessage";

const envelope = (
  message: RpcMessage,
  era: RpcWireEra,
): Result<JsonObject, InvalidError> =>
  match(message)(
    [
      rpcCall$(),
      ({
        content: { id, method, params },
      }: RpcCall): Result<
        JsonObject,
        InvalidError
      > =>
        isRpcId(id)
          ? ok({
              jsonrpc: "2.0",
              id,
              method,
              ...(isSome(params)
                ? { params: params.content }
                : {}),
            })
          : err(invalidWire("Invalid RPC id")),
    ],
    [
      rpcNotification$(),
      ({
        content: { method, params },
      }: RpcNotification): Result<
        JsonObject,
        InvalidError
      > =>
        ok({
          jsonrpc: "2.0",
          method,
          ...(isSome(params)
            ? { params: params.content }
            : {}),
        }),
    ],
    [
      rpcSuccess$(),
      ({
        content: { id, result },
      }: RpcSuccess): Result<
        JsonObject,
        InvalidError
      > =>
        isRpcId(id)
          ? ok({ jsonrpc: "2.0", id, result })
          : err(invalidWire("Invalid RPC id")),
    ],
    [
      rpcFailure$(),
      ({
        content: { id, error },
      }: RpcFailure): Result<
        JsonObject,
        InvalidError
      > =>
        Number.isSafeInteger(error.code) &&
        (!isSome(id) || isRpcId(id.content))
          ? ok({
              jsonrpc: "2.0",
              ...(isSome(id)
                ? { id: id.content }
                : era === "legacy"
                  ? { id: null }
                  : {}),
              error: {
                code: error.code,
                message: error.message,
                ...(isSome(error.data)
                  ? { data: error.data.content }
                  : {}),
              },
            })
          : err(
              invalidWire(
                "Invalid RPC error envelope",
              ),
            ),
    ],
  );

export const encodeFrame = (
  message: RpcMessage,
  era: RpcWireEra = "modern",
): Result<JsonObject, InvalidError> =>
  pipe(
    envelope(message, era),
    chainResult(asJsonObject),
  );

export const serializeFrame = (
  message: RpcMessage,
  era: RpcWireEra = "modern",
): Result<string, InvalidError> =>
  pipe(
    encodeFrame(message, era),
    chainResult((wire) =>
      ok(JSON.stringify(wire)),
    ),
  );
