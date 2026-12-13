import {
  type InvalidError,
  type Result,
  ok,
  err,
  isErr,
} from "plgg";
import { asContentBlock } from "plgg-mcp/domain/model/Content";
import {
  type JsonObject,
  type JsonValue,
  asJsonObject,
  invalidWire,
  isJsonObject,
  optionalFieldMatches,
  own,
} from "plgg-mcp/domain/model/Json";

const isBasicSamplingBlock = (
  value: JsonValue,
): boolean => {
  const block = asContentBlock(value);
  return (
    !isErr(block) &&
    (block.content.type === "text" ||
      block.content.type === "image" ||
      block.content.type === "audio")
  );
};

const isSamplingContent = (
  value: JsonValue,
): boolean =>
  Array.isArray(value)
    ? value.length > 0 &&
      value.every(isBasicSamplingBlock)
    : isBasicSamplingBlock(value);

const isSamplingMessage = (
  value: JsonValue,
): boolean =>
  isJsonObject(value) &&
  (value.role === "assistant" ||
    value.role === "user") &&
  value.content !== undefined &&
  isSamplingContent(value.content);

export const asInputParams = (
  method: string,
  params: JsonObject,
): Result<JsonObject, InvalidError> => {
  switch (method) {
    case "elicitation/create":
      return (!own(params, "mode") ||
        params.mode === "form") &&
        typeof params.message === "string" &&
        params.requestedSchema !== undefined &&
        isJsonObject(params.requestedSchema) &&
        params.requestedSchema.type === "object"
        ? ok(params)
        : err(
            invalidWire(
              "Invalid form elicitation parameters",
            ),
          );
    case "sampling/createMessage":
      return Array.isArray(params.messages) &&
        params.messages.every(
          isSamplingMessage,
        ) &&
        !own(params, "tools") &&
        !own(params, "toolChoice") &&
        optionalFieldMatches(
          params,
          "includeContext",
          (context) => context === "none",
        ) &&
        typeof params.maxTokens === "number" &&
        Number.isSafeInteger(params.maxTokens) &&
        params.maxTokens > 0
        ? ok(params)
        : err(
            invalidWire(
              "Invalid sampling parameters",
            ),
          );
    default:
      return ok(params);
  }
};

export const asInputResult = (
  method: string,
  value: unknown,
): Result<JsonObject, InvalidError> => {
  const decoded = asJsonObject(value);
  if (isErr(decoded))
    return err(
      invalidWire(
        "Invalid input handler response",
      ),
    );
  const result = decoded.content;
  const valid =
    method === "elicitation/create"
      ? (result.action === "accept" ||
          result.action === "decline" ||
          result.action === "cancel") &&
        optionalFieldMatches(
          result,
          "content",
          isJsonObject,
        )
      : method === "roots/list"
        ? Array.isArray(result.roots) &&
          result.roots.every(
            (root: JsonObject[string]) =>
              isJsonObject(root) &&
              typeof root.uri === "string" &&
              optionalFieldMatches(
                root,
                "name",
                (name) =>
                  typeof name === "string",
              ),
          )
        : typeof result.model === "string" &&
          (result.role === "assistant" ||
            result.role === "user") &&
          result.content !== undefined &&
          isSamplingContent(result.content);
  return valid
    ? ok(result)
    : err(
        invalidWire(
          "Invalid input handler response",
        ),
      );
};
