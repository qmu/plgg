import { type RpcId } from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type Result,
  err,
  isErr,
  ok,
  tryCatch,
} from "plgg";
import { type ClientCapabilities } from "plgg-mcp/domain/model/Capabilities";
import {
  type InputRequest,
  type InputRequests,
  type ContinuationState,
  type ResumedInput,
} from "plgg-mcp/domain/model/Mrtr";
import {
  type RpcWireError,
  isRpcId,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  type JsonObject,
  asJsonObject,
  isJsonObject,
  own,
} from "plgg-mcp/domain/model/Json";
import { missingRequiredClientCapability } from "plgg-mcp/domain/model/McpError";
import { invalidParams } from "plgg-mcp/domain/usecase/serverRequest";
import {
  asInputParams,
  asInputResult,
} from "plgg-mcp/domain/usecase/inputPayload";

export const invalidContinuation =
  (): RpcWireError =>
    invalidParams(
      "Invalid or expired MCP continuation",
    );

export const canContinue = (
  method: string,
): boolean =>
  method === "tools/call" ||
  method === "resources/read" ||
  method === "prompts/get";

const asInputRequest = (
  value: unknown,
): Result<InputRequest, RpcWireError> => {
  const input = asJsonObject(value);
  if (isErr(input))
    return err(invalidContinuation());
  const { method, params = {} } = input.content;
  return (method === "elicitation/create" ||
    method === "roots/list" ||
    method === "sampling/createMessage") &&
    isJsonObject(params) &&
    !isErr(asInputParams(method, params))
    ? ok({ method, params })
    : err(invalidContinuation());
};

export const asInputRequests = (
  value: unknown,
): Result<InputRequests, RpcWireError> => {
  const requests = asJsonObject(value);
  if (isErr(requests))
    return err(invalidContinuation());
  const entries = Object.entries(
    requests.content,
  );
  if (entries.length > 8)
    return err(invalidContinuation());
  // Build only after every entry has passed the wire decoder.
  const decoded: Array<[string, InputRequest]> =
    [];
  for (const [key, raw] of entries) {
    const input = asInputRequest(raw);
    if (key === "" || isErr(input))
      return err(invalidContinuation());
    decoded.push([key, input.content]);
  }
  return ok(Object.fromEntries(decoded));
};

export const asContinuationState = (
  value: unknown,
): Result<ContinuationState, RpcWireError> => {
  const object = asJsonObject(value);
  if (isErr(object))
    return err(invalidContinuation());
  const { state, requests, previousId } =
    object.content;
  const decoded = asInputRequests(requests);
  return state !== undefined &&
    isRpcId(previousId) &&
    !isErr(decoded)
    ? ok({
        state,
        requests: decoded.content,
        previousId,
      })
    : err(invalidContinuation());
};

export const checkInputCapabilities = (
  capabilities: ClientCapabilities,
  requests: InputRequests,
): Result<void, RpcWireError> => {
  const methods = new Set(
    Object.values(requests).map(
      ({ method }) => method,
    ),
  );
  const elicit = capabilities.elicitation;
  const missing: ClientCapabilities = {
    ...(methods.has("elicitation/create") &&
    (elicit === undefined ||
      (elicit.form === undefined &&
        elicit.url !== undefined))
      ? { elicitation: { form: {} } }
      : {}),
    ...(methods.has("roots/list") &&
    capabilities.roots === undefined
      ? { roots: {} }
      : {}),
    ...(methods.has("sampling/createMessage") &&
    capabilities.sampling === undefined
      ? { sampling: {} }
      : {}),
  };
  return Object.keys(missing).length === 0
    ? ok(undefined)
    : err(
        missingRequiredClientCapability(missing),
      );
};

export const acceptContinuation =
  (
    id: RpcId,
    params: JsonObject,
    capabilities: ClientCapabilities,
  ) =>
  ({
    state,
    requests,
    previousId,
  }: ContinuationState): Result<
    ResumedInput,
    RpcWireError
  > => {
    const { inputResponses: raw = {} } = params;
    const expected = Object.entries(requests);
    if (
      previousId === id ||
      !isJsonObject(raw) ||
      Object.keys(raw).length !== expected.length
    )
      return err(invalidContinuation());
    const supported = checkInputCapabilities(
      capabilities,
      requests,
    );
    if (isErr(supported)) return supported;
    // The handler decodes application-specific response content before acting.
    const responses: Array<[string, JsonObject]> =
      [];
    for (const [key, { method }] of expected) {
      const response = asInputResult(
        method,
        raw[key],
      );
      if (!own(raw, key) || isErr(response))
        return err(invalidContinuation());
      responses.push([key, response.content]);
    }
    return ok({
      state,
      responses: Object.fromEntries(responses),
    });
  };

export const parseContinuationJson = (
  value: string,
): Result<JsonObject, RpcWireError> => {
  const json = tryCatch(
    (raw: string): unknown => JSON.parse(raw),
    invalidContinuation,
  )(value);
  if (isErr(json)) return json;
  const decoded = asJsonObject(json.content);
  return isErr(decoded)
    ? err(invalidContinuation())
    : decoded;
};
