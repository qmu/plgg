import {
  type Option,
  type Result,
  err,
  isErr,
  isSome,
  none,
  ok,
  some,
} from "plgg";
import { INVALID_PARAMS } from "plgg-mcp/Rpc/model/RpcMessage";
import { isExactInteger } from "plgg-mcp/domain/model/DecimalInteger";
import {
  type JsonObject,
  type JsonValue,
  isJsonObject,
  jsonField,
  own,
} from "plgg-mcp/domain/model/Json";
import { headerMismatch } from "plgg-mcp/domain/model/McpError";
import { PROTOCOL_VERSION_META } from "plgg-mcp/domain/model/Meta";
import { type LegacyVersion } from "plgg-mcp/domain/model/ProtocolVersion";
import {
  type RpcCall,
  type RpcNotification,
  type RpcWireError,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import {
  decodeHeaderSentinel,
  encodeHeaderSentinel,
} from "plgg-mcp/domain/usecase/base64Sentinel";
import {
  type HeaderParameter,
  isHeaderToken,
} from "plgg-mcp/domain/usecase/headerParameters";

const versionHeader = "MCP-Protocol-Version";
const methodHeader = "Mcp-Method";
const nameHeader = "Mcp-Name";

export type MirrorHeaders = Readonly<
  Record<string, string>
>;
type HeaderInput =
  | MirrorHeaders
  | Iterable<readonly [string, string]>;

export type HeaderMirrorOptions =
  | Readonly<{
      era: "modern";
      parameters?: ReadonlyArray<HeaderParameter>;
    }>
  | Readonly<{
      era: "legacy";
      version: LegacyVersion;
      sendInitializeVersion?: boolean;
    }>;

type MirrorValue = string | number | boolean;

type Mirror = Readonly<{
  name: string;
  value: Option<MirrorValue>;
  sentinel: boolean;
}>;

const modernHeaders: HeaderMirrorOptions = {
  era: "modern",
};

const mirrorParameters = ({
  parameters = [],
}: Extract<
  HeaderMirrorOptions,
  { era: "modern" }
>): ReadonlyArray<HeaderParameter> => parameters;

const invalidParams = (
  message: string,
): RpcWireError =>
  wireError(INVALID_PARAMS, message);

const fieldAt = (
  path: ReadonlyArray<string>,
  object: JsonObject,
): Option<JsonValue> =>
  path.reduce<Option<JsonValue>>(
    (current, key) =>
      isSome(current) &&
      isJsonObject(current.content)
        ? jsonField(key)(current.content)
        : none(),
    some(object),
  );

const mirror = (
  name: string,
  value: Option<MirrorValue>,
  sentinel = false,
): Mirror => ({ name, value, sentinel });

const targetKey = (
  method: string,
): Option<"uri" | "name"> =>
  method === "resources/read"
    ? some("uri")
    : method === "tools/call" ||
        method === "prompts/get"
      ? some("name")
      : none();

const isMirrorValue = (
  type: HeaderParameter["type"],
  value: JsonValue,
): value is MirrorValue =>
  type === "integer"
    ? typeof value === "number" &&
      Number.isSafeInteger(value)
    : typeof value === type;

const parameterMirrors = (
  parameters: ReadonlyArray<HeaderParameter>,
  args: JsonObject,
): Result<
  ReadonlyArray<Mirror>,
  RpcWireError
> => {
  const known = new Set<string>();
  const mirrors: Mirror[] = [];
  // Keep omitted parameters in the plan so verification can reject
  // a known header when its corresponding body field is absent.
  for (const { name, path, type } of parameters) {
    const key = name.toLowerCase();
    if (
      !isHeaderToken(name) ||
      path.length === 0 ||
      known.has(key)
    ) {
      return err(
        invalidParams(
          "Invalid parameter mirror plan",
        ),
      );
    }
    known.add(key);
    const value = fieldAt(path, args);
    const header = `Mcp-Param-${name}`;
    if (!isSome(value) || value.content === null)
      mirrors.push(mirror(header, none(), true));
    else if (isMirrorValue(type, value.content))
      mirrors.push(
        mirror(header, some(value.content), true),
      );
    else return err(headerMismatch(header));
  }
  return ok(mirrors);
};

const modernMirrors = (
  request: RpcNotification["content"],
  parameters: ReadonlyArray<HeaderParameter>,
): Result<
  ReadonlyArray<Mirror>,
  RpcWireError
> => {
  const params = isSome(request.params)
    ? request.params.content
    : {};
  const version = fieldAt(
    ["_meta", PROTOCOL_VERSION_META],
    params,
  );
  if (
    !isSome(version) ||
    typeof version.content !== "string" ||
    version.content.length === 0
  ) {
    return err(
      invalidParams(
        "Missing or invalid protocol version metadata",
      ),
    );
  }
  const key = targetKey(request.method);
  const name = isSome(key)
    ? jsonField(key.content)(params)
    : none();
  if (
    isSome(key) &&
    (!isSome(name) ||
      typeof name.content !== "string")
  ) {
    return err(
      invalidParams(
        "Missing or invalid request target",
      ),
    );
  }
  const args =
    request.method === "tools/call"
      ? jsonField("arguments")(params)
      : none();
  if (isSome(args) && !isJsonObject(args.content))
    return err(
      invalidParams(
        "Tool arguments must be a JSON object",
      ),
    );
  const planned =
    request.method === "tools/call"
      ? parameterMirrors(
          parameters,
          isSome(args) &&
            isJsonObject(args.content)
            ? args.content
            : {},
        )
      : ok([]);
  return isErr(planned)
    ? planned
    : ok([
        mirror(
          versionHeader,
          some(version.content),
        ),
        mirror(
          methodHeader,
          some(request.method),
        ),
        mirror(
          nameHeader,
          isSome(name) &&
            typeof name.content === "string"
            ? some(name.content)
            : none(),
          true,
        ),
        ...planned.content,
      ]);
};

const isDirectMirror = (value: string): boolean =>
  value.length > 0 &&
  !/[^\x21-\x7e]|,/.test(value);

const putMirrors = (
  mirrors: ReadonlyArray<Mirror>,
): Result<MirrorHeaders, RpcWireError> => {
  const headers: Array<[string, string]> = [];
  // Encode values one at a time so a malformed value produces a typed error.
  for (const {
    name,
    value,
    sentinel,
  } of mirrors) {
    if (!isSome(value)) continue;
    const text = String(value.content);
    if (!sentinel && !isDirectMirror(text))
      return err(headerMismatch(name));
    const encoded = sentinel
      ? encodeHeaderSentinel(text)
      : ok(text);
    if (isErr(encoded))
      return err(headerMismatch(name));
    headers.push([name, encoded.content]);
  }
  return ok(Object.fromEntries(headers));
};

const offersVersion = (
  { params }: RpcNotification["content"],
  version: string,
): boolean =>
  isSome(params) &&
  own(params.content, "protocolVersion") &&
  params.content.protocolVersion === version;

export const buildHeaderMirror = (
  request: RpcCall | RpcNotification,
  options: HeaderMirrorOptions = modernHeaders,
): Result<MirrorHeaders, RpcWireError> => {
  if (options.era === "legacy") {
    if (request.content.method !== "initialize")
      return ok({
        [versionHeader]: options.version,
      });
    if (!options.sendInitializeVersion)
      return ok({});
    return offersVersion(
      request.content,
      options.version,
    )
      ? ok({ [versionHeader]: options.version })
      : err(headerMismatch(versionHeader));
  }
  const mirrors = modernMirrors(
    request.content,
    mirrorParameters(options),
  );
  return isErr(mirrors)
    ? mirrors
    : putMirrors(mirrors.content);
};

const matchesMirror = (
  raw: string,
  expected: MirrorValue,
  sentinel: boolean,
): boolean => {
  const decoded = sentinel
    ? decodeHeaderSentinel(raw)
    : ok(raw);
  return (
    !isErr(decoded) &&
    (typeof expected === "number"
      ? isExactInteger(decoded.content) &&
        Number(decoded.content) === expected
      : (sentinel ||
          isDirectMirror(decoded.content)) &&
        decoded.content === String(expected))
  );
};

const headerEntries = (
  headers: HeaderInput,
): Iterable<readonly [string, string]> =>
  Symbol.iterator in headers
    ? headers
    : Object.entries(headers);

export const verifyHeaderMirror = (
  headers: HeaderInput,
  request: RpcCall,
  options: HeaderMirrorOptions = modernHeaders,
): Result<void, RpcWireError> => {
  const initialize =
    request.content.method === "initialize";
  const mirrors =
    options.era === "modern"
      ? modernMirrors(
          request.content,
          mirrorParameters(options),
        )
      : ok([
          mirror(
            versionHeader,
            some(options.version),
          ),
        ]);
  if (isErr(mirrors)) return mirrors;

  const seen = new Map<string, string>();
  const known = new Set(
    mirrors.content.map(({ name }) =>
      name.toLowerCase(),
    ),
  );
  for (const [name, value] of headerEntries(
    headers,
  )) {
    const key = name.toLowerCase();
    if (!known.has(key)) continue;
    if (seen.has(key))
      return err(headerMismatch(key));
    seen.set(key, value);
  }
  for (const {
    name,
    value,
    sentinel,
  } of mirrors.content) {
    const raw = seen.get(name.toLowerCase());
    if (options.era === "legacy" && initialize) {
      if (raw === undefined) continue;
      if (!offersVersion(request.content, raw))
        return err(headerMismatch(name));
    }
    if (
      isSome(value)
        ? raw === undefined ||
          !matchesMirror(
            raw,
            value.content,
            sentinel,
          )
        : raw !== undefined
    ) {
      return err(headerMismatch(name));
    }
  }
  return ok(undefined);
};
