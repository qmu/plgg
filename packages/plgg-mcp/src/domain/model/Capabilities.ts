import {
  type InvalidError,
  type Result,
  chainResult,
  err,
  ok,
  pipe,
} from "plgg";
import {
  type JsonObject,
  type JsonValue,
  asJsonObject,
  invalidWire,
  isJsonObject,
  optionalFieldMatches,
} from "plgg-mcp/domain/model/Json";

export type Extensions = Readonly<
  Record<string, JsonObject>
>;

export type ClientCapabilities = JsonObject &
  Readonly<{
    experimental?: Extensions;
    roots?: JsonObject &
      Readonly<{ listChanged?: boolean }>;
    sampling?: JsonObject &
      Readonly<{
        context?: JsonObject;
        tools?: JsonObject;
      }>;
    elicitation?: JsonObject &
      Readonly<{
        form?: JsonObject;
        url?: JsonObject;
      }>;
    extensions?: Extensions;
  }>;

type CatalogCapability = JsonObject &
  Readonly<{ listChanged?: boolean }>;

export type ServerCapabilities = JsonObject &
  Readonly<{
    experimental?: Extensions;
    logging?: JsonObject;
    completions?: JsonObject;
    prompts?: CatalogCapability;
    resources?: CatalogCapability &
      Readonly<{ subscribe?: boolean }>;
    tools?: CatalogCapability;
    extensions?: Extensions;
  }>;

const extensionKey =
  /^(?:[a-z](?:[a-z0-9-]*[a-z0-9])?\.)*[a-z](?:[a-z0-9-]*[a-z0-9])?\/(?:[a-z0-9](?:[a-z0-9_.-]*[a-z0-9])?)?$/i;

const isObjectMap = (
  value: JsonValue,
): value is Extensions =>
  isJsonObject(value) &&
  Object.values(value).every(isJsonObject);

const isExtensions = (
  value: JsonValue,
): value is Extensions =>
  isObjectMap(value) &&
  Object.keys(value).every((name) =>
    extensionKey.test(name),
  );

export const asExtensions = (
  value: unknown,
): Result<Extensions, InvalidError> =>
  pipe(
    asJsonObject(value),
    chainResult((object) =>
      isExtensions(object)
        ? ok(object)
        : err(
            invalidWire("Invalid MCP extensions"),
          ),
    ),
  );

const hasObjectFields =
  (...keys: ReadonlyArray<string>) =>
  (value: JsonValue): boolean =>
    isJsonObject(value) &&
    keys.every((key) =>
      optionalFieldMatches(
        value,
        key,
        isJsonObject,
      ),
    );

const hasBooleanFields =
  (...keys: ReadonlyArray<string>) =>
  (value: JsonValue): boolean =>
    isJsonObject(value) &&
    keys.every((key) =>
      optionalFieldMatches(
        value,
        key,
        (field) => typeof field === "boolean",
      ),
    );

const hasSharedCapabilities = (
  value: JsonObject,
): boolean =>
  optionalFieldMatches(
    value,
    "experimental",
    isObjectMap,
  ) &&
  optionalFieldMatches(
    value,
    "extensions",
    isExtensions,
  );

const isClientCapabilities = (
  value: JsonObject,
): value is ClientCapabilities =>
  hasSharedCapabilities(value) &&
  optionalFieldMatches(
    value,
    "roots",
    hasBooleanFields("listChanged"),
  ) &&
  optionalFieldMatches(
    value,
    "sampling",
    hasObjectFields("context", "tools"),
  ) &&
  optionalFieldMatches(
    value,
    "elicitation",
    hasObjectFields("form", "url"),
  );

const isServerCapabilities = (
  value: JsonObject,
): value is ServerCapabilities =>
  hasSharedCapabilities(value) &&
  optionalFieldMatches(
    value,
    "logging",
    isJsonObject,
  ) &&
  optionalFieldMatches(
    value,
    "completions",
    isJsonObject,
  ) &&
  optionalFieldMatches(
    value,
    "tools",
    hasBooleanFields("listChanged"),
  ) &&
  optionalFieldMatches(
    value,
    "prompts",
    hasBooleanFields("listChanged"),
  ) &&
  optionalFieldMatches(
    value,
    "resources",
    hasBooleanFields("listChanged", "subscribe"),
  );

export const asClientCapabilities = (
  value: unknown,
): Result<ClientCapabilities, InvalidError> =>
  pipe(
    asJsonObject(value),
    chainResult((object) =>
      isClientCapabilities(object)
        ? ok(object)
        : err(
            invalidWire(
              "Invalid client capabilities",
            ),
          ),
    ),
  );

export const asServerCapabilities = (
  value: unknown,
): Result<ServerCapabilities, InvalidError> =>
  pipe(
    asJsonObject(value),
    chainResult((object) =>
      isServerCapabilities(object)
        ? ok(object)
        : err(
            invalidWire(
              "Invalid server capabilities",
            ),
          ),
    ),
  );
