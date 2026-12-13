import {
  type InvalidError,
  type Result,
  cast,
  chainResult,
  err,
  forProp,
  ok,
  pipe,
} from "plgg";
import {
  type ContentBlock,
  asContentBlock,
} from "plgg-mcp/domain/model/Content";
import {
  type JsonObject,
  type JsonValue,
  asJsonObject,
  decodeArray,
  invalidWire,
  isJsonObject,
  optionalFieldMatches,
} from "plgg-mcp/domain/model/Json";
import {
  type ResourceDescriptor,
  type ToolDescriptor,
} from "plgg-mcp/domain/model/Server";

export type ResourceTemplateDescriptor =
  JsonObject &
    Readonly<{
      uriTemplate: string;
      name: string;
      title?: string;
      description?: string;
      mimeType?: string;
      _meta?: JsonObject;
    }>;
export type PromptArgument = JsonObject &
  Readonly<{
    name: string;
    title?: string;
    description?: string;
    required?: boolean;
  }>;
export type PromptDescriptor = JsonObject &
  Readonly<{
    name: string;
    title?: string;
    description?: string;
    arguments?: ReadonlyArray<PromptArgument>;
    _meta?: JsonObject;
  }>;
export type PromptArguments = Readonly<
  Record<string, string>
>;

const isPromptArguments = (
  value: JsonObject,
): value is PromptArguments =>
  Object.values(value).every(
    (argument) => typeof argument === "string",
  );

export const asPromptArguments = (
  value: unknown,
): Result<PromptArguments, InvalidError> =>
  pipe(
    asJsonObject(value),
    chainResult((object) =>
      isPromptArguments(object)
        ? ok(object)
        : err(
            invalidWire(
              "Prompt arguments must be strings",
            ),
          ),
    ),
  );
export type PromptMessage = JsonObject &
  Readonly<{
    role: "user" | "assistant";
    content: ContentBlock;
  }>;
export type GetPromptResult = JsonObject &
  Readonly<{
    description?: string;
    messages: ReadonlyArray<PromptMessage>;
  }>;

const isString = (
  value: JsonValue,
): value is string => typeof value === "string";
const hasStrings = (
  object: JsonObject,
  ...keys: ReadonlyArray<string>
) =>
  keys.every((key) =>
    optionalFieldMatches(object, key, isString),
  );
const isNamed = (object: JsonObject) =>
  typeof object.name === "string" &&
  hasStrings(object, "description", "title");
const hasMeta = (object: JsonObject) =>
  optionalFieldMatches(
    object,
    "_meta",
    isJsonObject,
  );

const isToolDescriptor = (
  object: JsonObject,
): object is ToolDescriptor =>
  isNamed(object) &&
  object.inputSchema !== undefined &&
  isJsonObject(object.inputSchema) &&
  object.inputSchema.type === "object" &&
  optionalFieldMatches(
    object,
    "outputSchema",
    isJsonObject,
  ) &&
  optionalFieldMatches(
    object,
    "annotations",
    (value) =>
      isJsonObject(value) &&
      hasStrings(value, "title") &&
      [
        "readOnlyHint",
        "destructiveHint",
        "idempotentHint",
        "openWorldHint",
      ].every((key) =>
        optionalFieldMatches(
          value,
          key,
          (hint) => typeof hint === "boolean",
        ),
      ),
  ) &&
  hasMeta(object);

const isResourceDescriptor = (
  object: JsonObject,
): object is ResourceDescriptor =>
  isNamed(object) &&
  typeof object.uri === "string" &&
  hasStrings(object, "mimeType") &&
  hasMeta(object);

const isResourceTemplate = (
  object: JsonObject,
): object is ResourceTemplateDescriptor =>
  isNamed(object) &&
  typeof object.uriTemplate === "string" &&
  hasStrings(object, "mimeType") &&
  hasMeta(object);

const isPromptArgument = (
  value: JsonValue,
): value is PromptArgument =>
  isJsonObject(value) &&
  isNamed(value) &&
  optionalFieldMatches(
    value,
    "required",
    (required) => typeof required === "boolean",
  );

const isPromptDescriptor = (
  object: JsonObject,
): object is PromptDescriptor =>
  isNamed(object) &&
  hasMeta(object) &&
  optionalFieldMatches(
    object,
    "arguments",
    (value) =>
      Array.isArray(value) &&
      value.every(isPromptArgument),
  );

const descriptor =
  <T extends JsonObject>(
    name: string,
    isDescriptor: (
      value: JsonObject,
    ) => value is T,
  ) =>
  (value: unknown): Result<T, InvalidError> =>
    pipe(
      asJsonObject(value),
      chainResult((json) =>
        isDescriptor(json)
          ? ok(json)
          : err(
              invalidWire(
                `Invalid ${name} descriptor`,
              ),
            ),
      ),
    );

export const asToolDescriptor = descriptor(
  "tool",
  isToolDescriptor,
);
export const asResourceDescriptor = descriptor(
  "resource",
  isResourceDescriptor,
);
export const asResourceTemplateDescriptor =
  descriptor(
    "resource template",
    isResourceTemplate,
  );
export const asPromptDescriptor = descriptor(
  "prompt",
  isPromptDescriptor,
);

const asPromptRole = (
  value: unknown,
): Result<PromptMessage["role"], InvalidError> =>
  value === "user" || value === "assistant"
    ? ok(value)
    : err(
        invalidWire(
          "Invalid prompt message role",
        ),
      );

const asPromptMessage = (
  value: unknown,
): Result<PromptMessage, InvalidError> =>
  cast(
    value,
    asJsonObject,
    forProp("role", asPromptRole),
    forProp("content", asContentBlock),
  );

export const asGetPromptResult = (
  value: unknown,
): Result<GetPromptResult, InvalidError> =>
  pipe(
    asJsonObject(value),
    chainResult((object) =>
      hasStrings(object, "description") &&
      hasMeta(object)
        ? cast(
            object,
            forProp(
              "messages",
              decodeArray(asPromptMessage),
            ),
          )
        : err(
            invalidWire("Invalid prompt result"),
          ),
    ),
  );
