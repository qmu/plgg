import {
  type InvalidError,
  type Result,
  err,
  isErr,
  ok,
} from "plgg";
import {
  type JsonValue,
  asJsonObject,
  invalidWire,
  isJsonObject,
  own,
} from "plgg-mcp/domain/model/Json";

export type HeaderParameter = Readonly<{
  name: string;
  path: ReadonlyArray<string>;
  type: "string" | "integer" | "boolean";
}>;

export const isHeaderToken = (
  value: string,
): boolean =>
  value.length > 0 &&
  !/[^!#$%&'*+.^_`|~0-9a-z-]/i.test(value);

const schemaMaps = [
  "$defs",
  "definitions",
  "patternProperties",
  "dependentSchemas",
  "dependencies",
];
const schemaArrays = [
  "allOf",
  "anyOf",
  "oneOf",
  "prefixItems",
];
const schemaValues = [
  "additionalItems",
  "additionalProperties",
  "contains",
  "contentSchema",
  "else",
  "if",
  "items",
  "not",
  "propertyNames",
  "then",
  "unevaluatedItems",
  "unevaluatedProperties",
];

const schemaChildren = (
  value: JsonValue,
): ReadonlyArray<JsonValue> =>
  Array.isArray(value) ? value : [value];

const visitSchema = (
  schema: JsonValue,
  path: ReadonlyArray<string>,
  reachable: boolean,
  parameters: Map<string, HeaderParameter>,
): Result<void, InvalidError> => {
  if (!isJsonObject(schema)) return ok(undefined);
  // Visit subschemas only. Literal objects inside default, enum and examples
  // can contain a field called x-mcp-header without declaring a mirror.
  if (own(schema, "x-mcp-header")) {
    const name = schema["x-mcp-header"];
    const type = schema.type;
    if (
      !reachable ||
      path.length === 0 ||
      typeof name !== "string" ||
      !isHeaderToken(name) ||
      (type !== "string" &&
        type !== "integer" &&
        type !== "boolean") ||
      parameters.has(name.toLowerCase())
    ) {
      return err(
        invalidWire(
          "Invalid x-mcp-header annotation",
        ),
      );
    }
    parameters.set(name.toLowerCase(), {
      name,
      path,
      type,
    });
  }
  for (const [key, value] of Object.entries(
    schema,
  )) {
    if (
      (key === "properties" ||
        schemaMaps.includes(key)) &&
      isJsonObject(value)
    ) {
      for (const [
        property,
        child,
      ] of Object.entries(value)) {
        const result = visitSchema(
          child,
          [...path, property],
          reachable && key === "properties",
          parameters,
        );
        if (isErr(result)) return result;
      }
    } else if (
      schemaArrays.includes(key) ||
      schemaValues.includes(key)
    ) {
      for (const child of schemaChildren(value)) {
        const result = visitSchema(
          child,
          path,
          false,
          parameters,
        );
        if (isErr(result)) return result;
      }
    }
  }
  return ok(undefined);
};

export const compileHeaderParameters = (
  schema: unknown,
): Result<
  ReadonlyArray<HeaderParameter>,
  InvalidError
> => {
  const decoded = asJsonObject(schema);
  if (isErr(decoded)) return decoded;
  const parameters = new Map<
    string,
    HeaderParameter
  >();
  const result = visitSchema(
    decoded.content,
    [],
    true,
    parameters,
  );
  return isErr(result)
    ? result
    : ok(Array.from(parameters.values()));
};
