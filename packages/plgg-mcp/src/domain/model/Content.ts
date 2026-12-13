import {
  type InvalidError,
  type Option,
  type Result,
  chainResult,
  err,
  isSome,
  none,
  some,
  ok,
  pipe,
} from "plgg";
import {
  type JsonObject,
  type JsonValue,
  asJsonObject,
  invalidWire,
  isJsonObject,
  jsonField,
  optionalFieldMatches,
  own,
} from "plgg-mcp/domain/model/Json";
import {
  type ProtocolVersion,
  MODERN_VERSION,
} from "plgg-mcp/domain/model/ProtocolVersion";
import { isBase64 } from "plgg-mcp/domain/model/Base64";

export type ContentAnnotations = JsonObject &
  Readonly<{
    audience?: ReadonlyArray<
      "user" | "assistant"
    >;
    priority?: number;
    lastModified?: string;
  }>;

type AnnotatedContent = JsonObject &
  Readonly<{
    annotations?: ContentAnnotations;
    _meta?: JsonObject;
  }>;

type ResourceBody = JsonObject &
  Readonly<{
    uri: string;
    mimeType?: string;
    _meta?: JsonObject;
  }>;

export type TextResourceContents = ResourceBody &
  Readonly<{ text: string }>;
export type BlobResourceContents = ResourceBody &
  Readonly<{ blob: string }>;
export type ResourceContents =
  TextResourceContents | BlobResourceContents;

export type TextContent = AnnotatedContent &
  Readonly<{ type: "text"; text: string }>;
export type ImageContent = AnnotatedContent &
  Readonly<{
    type: "image";
    data: string;
    mimeType: string;
  }>;
export type AudioContent = AnnotatedContent &
  Readonly<{
    type: "audio";
    data: string;
    mimeType: string;
  }>;
export type ResourceLink = AnnotatedContent &
  Readonly<{
    type: "resource_link";
    uri: string;
    name: string;
    title?: string;
    description?: string;
    mimeType?: string;
    size?: number;
  }>;
export type EmbeddedResource = AnnotatedContent &
  Readonly<{
    type: "resource";
    resource: ResourceContents;
  }>;
export type ContentBlock =
  | TextContent
  | ImageContent
  | AudioContent
  | ResourceLink
  | EmbeddedResource;

const isString = (
  value: unknown,
): value is string => typeof value === "string";

const isAnnotations = (
  value: JsonValue,
): value is ContentAnnotations =>
  isJsonObject(value) &&
  optionalFieldMatches(
    value,
    "audience",
    (field) =>
      Array.isArray(field) &&
      field.every(
        (role: unknown) =>
          role === "user" || role === "assistant",
      ),
  ) &&
  optionalFieldMatches(
    value,
    "priority",
    (field) =>
      typeof field === "number" &&
      field >= 0 &&
      field <= 1,
  ) &&
  optionalFieldMatches(
    value,
    "lastModified",
    isString,
  );

const isResourceContents = (
  value: JsonValue,
): value is ResourceContents =>
  isJsonObject(value) &&
  isString(value.uri) &&
  optionalFieldMatches(
    value,
    "mimeType",
    isString,
  ) &&
  optionalFieldMatches(
    value,
    "_meta",
    isJsonObject,
  ) &&
  (own(value, "text")
    ? isString(value.text) && !own(value, "blob")
    : isString(value.blob) &&
      isBase64(value.blob));

export const asResourceContents = (
  value: unknown,
): Result<ResourceContents, InvalidError> =>
  pipe(
    asJsonObject(value),
    chainResult((object) =>
      isResourceContents(object)
        ? ok(object)
        : err(
            invalidWire(
              "Invalid resource contents",
            ),
          ),
    ),
  );

const isResourceLink = (
  value: JsonObject,
): boolean =>
  isString(value.uri) &&
  isString(value.name) &&
  optionalFieldMatches(
    value,
    "title",
    isString,
  ) &&
  optionalFieldMatches(
    value,
    "description",
    isString,
  ) &&
  optionalFieldMatches(
    value,
    "mimeType",
    isString,
  ) &&
  optionalFieldMatches(
    value,
    "size",
    (size) =>
      typeof size === "number" &&
      Number.isSafeInteger(size) &&
      size >= 0,
  ) &&
  optionalFieldMatches(
    value,
    "icons",
    (icons) =>
      Array.isArray(icons) && icons.every(isIcon),
  );

const isIcon = (value: JsonValue): boolean =>
  isJsonObject(value) &&
  isString(value.src) &&
  optionalFieldMatches(
    value,
    "mimeType",
    isString,
  ) &&
  optionalFieldMatches(
    value,
    "sizes",
    (sizes) =>
      Array.isArray(sizes) &&
      sizes.every(isString),
  ) &&
  optionalFieldMatches(
    value,
    "theme",
    (theme) =>
      theme === "light" || theme === "dark",
  );

const isContentBlock = (
  value: JsonValue,
): value is ContentBlock =>
  isJsonObject(value) &&
  optionalFieldMatches(
    value,
    "_meta",
    isJsonObject,
  ) &&
  optionalFieldMatches(
    value,
    "annotations",
    isAnnotations,
  ) &&
  (value.type === "text"
    ? isString(value.text)
    : value.type === "image" ||
        value.type === "audio"
      ? isString(value.data) &&
        isBase64(value.data) &&
        isString(value.mimeType)
      : value.type === "resource_link"
        ? isResourceLink(value)
        : value.type === "resource" &&
          value.resource !== undefined &&
          isResourceContents(value.resource));

export const asContentBlock = (
  value: unknown,
): Result<ContentBlock, InvalidError> =>
  pipe(
    asJsonObject(value),
    chainResult((object) =>
      isContentBlock(object)
        ? ok(object)
        : err(
            invalidWire("Invalid content block"),
          ),
    ),
  );

export type CallToolResult = Readonly<{
  content: ReadonlyArray<ContentBlock>;
  structuredContent: Option<JsonValue>;
  isError: boolean;
  meta: Option<JsonObject>;
}>;

const isContentArray = (
  value: JsonValue | undefined,
): value is ReadonlyArray<ContentBlock> =>
  Array.isArray(value) &&
  value.every(isContentBlock);

const decodeToolResult =
  (version: ProtocolVersion) =>
  (
    object: JsonObject,
  ): Result<CallToolResult, InvalidError> => {
    const content = object.content;
    const structuredContent = jsonField(
      "structuredContent",
    )(object);
    const meta = object._meta;
    return isContentArray(content) &&
      (version === MODERN_VERSION ||
        !isSome(structuredContent) ||
        isJsonObject(
          structuredContent.content,
        )) &&
      optionalFieldMatches(
        object,
        "isError",
        (field) => typeof field === "boolean",
      ) &&
      optionalFieldMatches(
        object,
        "_meta",
        isJsonObject,
      )
      ? ok({
          content,
          structuredContent,
          isError: object.isError === true,
          meta:
            meta !== undefined &&
            isJsonObject(meta)
              ? some(meta)
              : none(),
        })
      : err(
          invalidWire("Invalid tool call result"),
        );
  };

export const asCallToolResult =
  (version: ProtocolVersion) =>
  (
    value: unknown,
  ): Result<CallToolResult, InvalidError> =>
    pipe(
      asJsonObject(value),
      chainResult(decodeToolResult(version)),
    );
