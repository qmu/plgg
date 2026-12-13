import { type RpcId } from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type Box,
  type Result,
  box,
  pattern,
  isBoxWithTag,
} from "plgg";
import {
  type JsonObject,
  type JsonValue,
} from "plgg-mcp/domain/model/Json";
import { type RpcWireError } from "plgg-mcp/domain/model/RpcMessage";

export type InputRequest = Readonly<{
  method:
    | "elicitation/create"
    | "roots/list"
    | "sampling/createMessage";
  params?: JsonObject;
}>;
export type InputRequests = Readonly<
  Record<string, InputRequest>
>;
export type InputRequired = Box<
  "InputRequired",
  Readonly<{
    state: JsonValue;
    requests: InputRequests;
  }>
>;

export const inputRequired = (
  state: JsonValue,
  requests: InputRequests = {},
): InputRequired =>
  box("InputRequired")({ state, requests });
export const isInputRequired = (
  value: unknown,
): value is InputRequired =>
  isBoxWithTag("InputRequired")(value);
export const inputRequired$ = () =>
  pattern("InputRequired")();

export type ResumedInput = Readonly<{
  state: JsonValue;
  responses: Readonly<Record<string, JsonObject>>;
}>;

export type StateBinding = Readonly<{
  principal: string;
  method: string;
  target: string;
  arguments: JsonObject;
}>;
export type ContinuationState = Readonly<{
  state: JsonValue;
  requests: InputRequests;
  previousId: RpcId;
}>;

export type NonceStore = Readonly<{
  /** Atomically record an unexpired nonce until expiry. Return false on replay or refusal. */
  consumeOnce: (
    nonce: string,
    expiresAtMs: number,
  ) => Promise<boolean>;
}>;

export type StateSealer = Readonly<{
  seal: (
    binding: StateBinding,
    state: ContinuationState,
  ) => Promise<Result<string, RpcWireError>>;
  /** Verify binding, inputs and expiry, then atomically consume the nonce. */
  open: (
    binding: StateBinding,
    token: string,
    accept: (
      state: ContinuationState,
    ) => Result<ResumedInput, RpcWireError>,
  ) => Promise<
    Result<ResumedInput, RpcWireError>
  >;
}>;
