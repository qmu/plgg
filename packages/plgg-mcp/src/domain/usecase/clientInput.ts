import {
  asSoftStr,
  box,
  err,
  isErr,
  isSome,
  ok,
  some,
} from "plgg";
import {
  INVALID_PARAMS,
  METHOD_NOT_FOUND,
  INTERNAL_ERROR,
} from "plgg-mcp/Rpc/model/RpcMessage";
import {
  type ClientReply,
  type ClientResult,
  type InputHandler,
  type InputHandlers,
  invalidPayload,
  requestCancelled,
} from "plgg-mcp/domain/model/Client";
import {
  asInputParams,
  asInputResult,
} from "plgg-mcp/domain/usecase/inputPayload";
import {
  type JsonObject,
  asJsonObject,
  isJsonObject,
  optionalFieldMatches,
  optionalJsonField,
} from "plgg-mcp/domain/model/Json";
import {
  type RpcCall,
  rpcFailure,
  rpcSuccess,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";

const inputHandler = (
  handlers: InputHandlers,
  method: string,
): InputHandler | undefined => {
  switch (method) {
    case "elicitation/create":
      return handlers.elicitation;
    case "sampling/createMessage":
      return handlers.sampling;
    case "roots/list":
      return handlers.roots;
    default:
      return undefined;
  }
};

type PlannedInput = Readonly<{
  key: string;
  method: string;
  params: JsonObject;
  handle: InputHandler;
}>;

export const continuationParams = async (
  result: JsonObject,
  handlers: InputHandlers,
  signal: AbortSignal,
): ClientResult<JsonObject> => {
  const state = optionalJsonField(
    "requestState",
    asSoftStr,
  )(result);
  const requests = optionalJsonField(
    "inputRequests",
    asJsonObject,
  )(result);
  if (
    isErr(state) ||
    isErr(requests) ||
    (!isSome(state.content) &&
      !isSome(requests.content))
  )
    return err(
      invalidPayload(
        "Invalid input_required result",
      ),
    );

  // Validate every request before invoking caller-supplied interactive handlers.
  const plan: PlannedInput[] = [];
  if (isSome(requests.content)) {
    for (const [key, input] of Object.entries(
      requests.content.content,
    )) {
      if (
        !isJsonObject(input) ||
        typeof input.method !== "string" ||
        !optionalFieldMatches(
          input,
          "params",
          isJsonObject,
        )
      )
        return err(
          invalidPayload("Invalid input request"),
        );
      const { method, params = {} } = input;
      const handle = inputHandler(
        handlers,
        method,
      );
      if (
        handle === undefined ||
        (method === "elicitation/create" &&
          isJsonObject(params) &&
          params.mode === "url")
      )
        return err(
          box("MrtrHandlerMissing")(method),
        );
      if (!isJsonObject(params))
        return err(
          invalidPayload(
            "Invalid input request parameters",
          ),
        );
      const decoded = asInputParams(
        method,
        params,
      );
      if (isErr(decoded))
        return err(
          invalidPayload(
            decoded.content.content.message,
          ),
        );
      plan.push({
        key,
        method,
        params: decoded.content,
        handle,
      });
    }
  }
  const responses: Array<[string, JsonObject]> =
    [];
  // Sequence interactive handlers so callers can prompt one user at a time.
  for (const {
    key,
    method,
    params,
    handle,
  } of plan) {
    if (signal.aborted)
      return err(requestCancelled());
    const response = await handle(params, signal);
    if (isErr(response)) return response;
    const decoded = asInputResult(
      method,
      response.content,
    );
    if (isErr(decoded))
      return err(
        invalidPayload(
          decoded.content.content.message,
        ),
      );
    responses.push([key, decoded.content]);
  }
  return ok({
    ...(isSome(requests.content)
      ? {
          inputResponses:
            Object.fromEntries(responses),
        }
      : {}),
    ...(isSome(state.content)
      ? { requestState: state.content.content }
      : {}),
  });
};

export const respondToLegacyInput = async (
  request: RpcCall,
  handlers: InputHandlers,
  signal: AbortSignal,
): Promise<ClientReply> => {
  const { method, id, params } = request.content;
  if (method === "ping")
    return rpcSuccess(id, {});
  const input = isSome(params)
    ? params.content
    : {};
  const handle = inputHandler(handlers, method);
  if (
    handle === undefined ||
    (method === "elicitation/create" &&
      input.mode === "url")
  )
    return rpcFailure(
      some(id),
      wireError(
        METHOD_NOT_FOUND,
        "Client method not found",
      ),
    );
  const decoded = asInputParams(method, input);
  if (isErr(decoded))
    return rpcFailure(
      some(id),
      wireError(
        INVALID_PARAMS,
        decoded.content.content.message,
      ),
    );
  const result = await handle(
    decoded.content,
    signal,
  );
  const response = isErr(result)
    ? result
    : asInputResult(method, result.content);
  return isErr(response)
    ? rpcFailure(
        some(id),
        wireError(
          INTERNAL_ERROR,
          "Client input handler failed",
        ),
      )
    : rpcSuccess(id, response.content);
};
