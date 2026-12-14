import {
  type Box,
  type InvalidError,
  type Option,
  type Result,
  box,
  err,
  none,
  ok,
  pattern,
} from "plgg";
import {
  type JsonObject,
  type JsonValue,
  invalidWire,
} from "plgg-mcp/domain/model/Json";
import { type RpcId } from "plgg-mcp/Rpc/model/RpcMessage";

export type RpcMessage =
  | RpcCall
  | RpcNotification
  | RpcSuccess
  | RpcFailure;

export type RpcCall = Box<
  "RpcCall",
  Readonly<{
    id: RpcId;
    method: string;
    params: Option<JsonObject>;
  }>
>;

export type RpcNotification = Box<
  "RpcNotification",
  Readonly<{
    method: string;
    params: Option<JsonObject>;
  }>
>;

export type RpcSuccess = Box<
  "RpcSuccess",
  Readonly<{
    id: RpcId;
    result: JsonObject;
  }>
>;

export type RpcWireError = Readonly<{
  code: number;
  message: string;
  data: Option<JsonValue>;
}>;

export const wireError = (
  code: number,
  message: string,
  data: Option<JsonValue> = none(),
): RpcWireError => ({ code, message, data });

export type RpcFailure = Box<
  "RpcFailure",
  Readonly<{
    id: Option<RpcId>;
    error: RpcWireError;
  }>
>;

export const isRpcId = (
  value: unknown,
): value is RpcId =>
  typeof value === "string" ||
  (typeof value === "number" &&
    Number.isSafeInteger(value));

export const asRpcId = (
  value: unknown,
): Result<RpcId, InvalidError> =>
  isRpcId(value)
    ? ok(value)
    : err(invalidWire("Invalid RPC id"));

export const rpcCall = (
  id: RpcId,
  method: string,
  params: Option<JsonObject> = none(),
): RpcCall =>
  box("RpcCall")({ id, method, params });

export const rpcNotification = (
  method: string,
  params: Option<JsonObject> = none(),
): RpcNotification =>
  box("RpcNotification")({ method, params });

export const rpcSuccess = (
  id: RpcId,
  result: JsonObject,
): RpcSuccess =>
  box("RpcSuccess")({ id, result });

export const rpcFailure = (
  id: Option<RpcId>,
  error: RpcWireError,
): RpcFailure => box("RpcFailure")({ id, error });

export const rpcCall$ = () =>
  pattern("RpcCall")();
export const rpcNotification$ = () =>
  pattern("RpcNotification")();
export const rpcSuccess$ = () =>
  pattern("RpcSuccess")();
export const rpcFailure$ = () =>
  pattern("RpcFailure")();
