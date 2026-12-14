import {
  type InvalidError,
  type Option,
  type Result,
  chainResult,
  err,
  invalidError,
  isErr,
  mapResult,
  none,
  ok,
  pipe,
  some,
  tryCatch,
} from "plgg";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonObject
  | ReadonlyArray<JsonValue>;

export type JsonObject = {
  readonly [key: string]: JsonValue;
};

export const invalidWire = (
  message: string,
): InvalidError => invalidError({ message });

export const own = (
  value: object,
  key: string,
): boolean =>
  Object.prototype.hasOwnProperty.call(
    value,
    key,
  );

export const jsonField =
  (key: string) =>
  (object: JsonObject): Option<JsonValue> =>
    own(object, key) && object[key] !== undefined
      ? some(object[key])
      : none();

export const isJsonObject = (
  value: JsonValue,
): value is JsonObject =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value);

const isPlainObject = (
  value: unknown,
): value is Record<string, unknown> =>
  value !== null &&
  typeof value === "object" &&
  (Object.getPrototypeOf(value) ===
    Object.prototype ||
    Object.getPrototypeOf(value) === null);

export const decodeArray =
  <T>(
    decode: (
      value: unknown,
    ) => Result<T, InvalidError>,
  ) =>
  (
    value: unknown,
  ): Result<ReadonlyArray<T>, InvalidError> => {
    if (!Array.isArray(value))
      return err(
        invalidWire("Expected an array"),
      );
    const items: T[] = [];
    // A single pass avoids copying the prefix on each element.
    for (const entry of value) {
      const item = decode(entry);
      if (isErr(item)) return item;
      items.push(item.content);
    }
    return ok(items);
  };

const decodeObject = (
  depth: number,
  value: Record<string, unknown>,
): Result<JsonObject, InvalidError> => {
  const entries: Array<[string, JsonValue]> = [];
  // Snapshot own fields before serializing and preserve keys such as "__proto__".
  for (const [key, raw] of Object.entries(
    value,
  )) {
    const decoded = decodeJson(depth + 1)(raw);
    if (isErr(decoded)) return decoded;
    entries.push([key, decoded.content]);
  }
  return ok(Object.fromEntries(entries));
};

const decodeJson =
  (depth: number) =>
  (
    value: unknown,
  ): Result<JsonValue, InvalidError> =>
    depth > 128
      ? err(
          invalidWire(
            "JSON nesting limit exceeded",
          ),
        )
      : value === null ||
          typeof value === "string" ||
          typeof value === "boolean" ||
          (typeof value === "number" &&
            Number.isFinite(value))
        ? ok(value)
        : Array.isArray(value)
          ? decodeArray(decodeJson(depth + 1))(
              value,
            )
          : isPlainObject(value)
            ? decodeObject(depth, value)
            : err(
                invalidWire(
                  "Expected a JSON value",
                ),
              );

/** Wire null is a JSON value. Use Option to represent an omitted field. */
export const asJsonValue = (
  value: unknown,
): Result<JsonValue, InvalidError> =>
  pipe(
    tryCatch(decodeJson(0), () =>
      invalidWire("Unreadable JSON value"),
    )(value),
    chainResult((decoded) => decoded),
  );

export const asJsonObject = (
  value: unknown,
): Result<JsonObject, InvalidError> =>
  pipe(
    asJsonValue(value),
    chainResult((json: JsonValue) =>
      isJsonObject(json)
        ? ok(json)
        : err(
            invalidWire("Expected a JSON object"),
          ),
    ),
  );

export const optionalJsonField =
  <T>(
    key: string,
    decode: (
      value: unknown,
    ) => Result<T, InvalidError>,
  ) =>
  (
    object: JsonObject,
  ): Result<Option<T>, InvalidError> =>
    own(object, key)
      ? pipe(
          decode(object[key]),
          mapResult((value: T) => some(value)),
        )
      : ok(none());

export const optionalFieldMatches = (
  object: JsonObject,
  key: string,
  matches: (value: JsonValue) => boolean,
): boolean => {
  const value = object[key];
  return (
    !own(object, key) ||
    (value !== undefined && matches(value))
  );
};
