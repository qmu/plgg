import {
  type Option,
  type Result,
  asRawObj,
  chainResult,
  err,
  isErr,
  isSome,
  none,
  ok,
  pipe,
  some,
  tryCatch,
} from "plgg";
import {
  type RpcId,
  INVALID_PARAMS,
  INVALID_REQUEST,
  PARSE_ERROR,
} from "plgg-mcp/Rpc/model/RpcMessage";
import { isExactInteger } from "plgg-mcp/domain/model/DecimalInteger";
import {
  type JsonObject,
  asJsonObject,
  isJsonObject,
  jsonField,
  own,
} from "plgg-mcp/domain/model/Json";
import { type RpcWireEra } from "plgg-mcp/domain/model/ProtocolVersion";
import {
  type RpcMessage,
  type RpcWireError,
  wireError,
  isRpcId,
  rpcCall,
  rpcFailure,
  rpcNotification,
  rpcSuccess,
} from "plgg-mcp/domain/model/RpcMessage";

export type RpcFrameError = RpcWireError &
  Readonly<{ id: Option<RpcId> }>;
type DecodedFrame = Result<
  RpcMessage,
  RpcFrameError
>;

const frameError = (
  code: number,
  message: string,
  id: Option<RpcId> = none(),
): RpcFrameError => ({
  ...wireError(code, message),
  id,
});

const invalidFrame = (
  id: Option<RpcId>,
): DecodedFrame =>
  err(
    frameError(
      INVALID_REQUEST,
      "Invalid JSON-RPC envelope",
      id,
    ),
  );

const parseJson = tryCatch(
  (frame: string): unknown => JSON.parse(frame),
  () => frameError(PARSE_ERROR, "Invalid JSON"),
);

// JSON.parse validates the grammar first. Inspect the original key
// and number spellings before dispatch, since parsing collapses
// both duplicate keys and fractions below IEEE 754 precision.
const inspectTokens = (
  frame: string,
): Readonly<{
  invalid: boolean;
  unreadableId: boolean;
}> => {
  const scopes: Array<{
    keys: Set<string>;
    rpcError: boolean;
  }> = [];
  const tokens =
    /("(?:[^"\\]|\\[\s\S])*")(?:[\t\r\n ]*(:)[\t\r\n ]*(-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?)?)?|[{}\[\]]/g;
  let invalid = false;
  let unreadableId = false;
  let nextIsRpcError = false;
  for (const [
    token,
    quoted,
    colon,
    numeric,
  ] of frame.matchAll(tokens)) {
    const rpcError =
      nextIsRpcError && token === "{";
    nextIsRpcError = false;
    if (token === "{" || token === "[")
      scopes.push({ keys: new Set(), rpcError });
    else if (token === "}" || token === "]")
      scopes.pop();
    else if (
      quoted !== undefined &&
      colon !== undefined
    ) {
      const key: unknown = JSON.parse(quoted);
      const scope = scopes[scopes.length - 1];
      if (
        typeof key !== "string" ||
        scope === undefined
      )
        continue;
      const atRoot = scopes.length === 1;
      nextIsRpcError = atRoot && key === "error";
      const isId = atRoot && key === "id";
      const invalidInteger =
        numeric !== undefined &&
        (isId ||
          (scope.rpcError && key === "code")) &&
        !isExactInteger(numeric);
      if (scope.keys.has(key) || invalidInteger) {
        invalid = true;
        if (isId) unreadableId = true;
      }
      scope.keys.add(key);
    }
  }
  return { invalid, unreadableId };
};

const decodeCall = (
  wire: JsonObject,
  method: string,
  id: Option<RpcId>,
): DecodedFrame => {
  const params = wire.params;
  if (
    params !== undefined &&
    !isJsonObject(params)
  )
    return err(
      frameError(
        INVALID_PARAMS,
        "Params must be a JSON object",
        id,
      ),
    );
  const argumentsObject =
    params === undefined ? none() : some(params);
  return isSome(id)
    ? ok(
        rpcCall(
          id.content,
          method,
          argumentsObject,
        ),
      )
    : ok(
        rpcNotification(method, argumentsObject),
      );
};

const decodeError = (
  wire: JsonObject,
  id: Option<RpcId>,
): DecodedFrame => {
  const error = wire.error;
  return error !== undefined &&
    isJsonObject(error) &&
    typeof error.code === "number" &&
    Number.isSafeInteger(error.code) &&
    typeof error.message === "string"
    ? ok(
        rpcFailure(
          id,
          wireError(
            error.code,
            error.message,
            jsonField("data")(error),
          ),
        ),
      )
    : invalidFrame(id);
};

const decodeEnvelope = (
  wire: JsonObject,
  era: RpcWireEra | "either",
): DecodedFrame => {
  const {
    id: rawId,
    jsonrpc,
    method,
    result,
  } = wire;
  const id = isRpcId(rawId)
    ? some(rawId)
    : none();
  const hasId = own(wire, "id");
  const hasResult = own(wire, "result");
  const hasError = own(wire, "error");
  const legacyNullId =
    rawId === null && era !== "modern";
  const missingErrorId =
    !hasId && era !== "legacy";

  return jsonrpc !== "2.0"
    ? invalidFrame(id)
    : own(wire, "method")
      ? typeof method === "string" &&
        !hasResult &&
        !hasError &&
        (!hasId || isRpcId(rawId))
        ? decodeCall(wire, method, id)
        : invalidFrame(id)
      : own(wire, "params") ||
          hasResult === hasError
        ? invalidFrame(id)
        : hasResult
          ? result !== undefined &&
            isJsonObject(result) &&
            isRpcId(rawId)
            ? ok(rpcSuccess(rawId, result))
            : invalidFrame(id)
          : isRpcId(rawId) ||
              legacyNullId ||
              missingErrorId
            ? decodeError(wire, id)
            : invalidFrame(id);
};

/** Decode one MCP JSON-RPC frame. During discovery the peer era can be unknown. */
export const parseFrame = (
  frame: string,
  era: RpcWireEra | "either" = "either",
): DecodedFrame =>
  frame.length > 1_048_576
    ? err(
        frameError(
          PARSE_ERROR,
          "JSON frame exceeds the size limit",
        ),
      )
    : pipe(
        parseJson(frame),
        chainResult(
          (raw: unknown): DecodedFrame => {
            const rawObject =
              asRawObj<Record<string, unknown>>(
                raw,
              );
            if (
              isErr(rawObject) ||
              Array.isArray(raw)
            )
              return invalidFrame(none());
            const { invalid, unreadableId } =
              inspectTokens(frame);
            const id = rawObject.content.id;
            const knownId =
              !unreadableId && isRpcId(id)
                ? some(id)
                : none();
            if (invalid)
              return invalidFrame(knownId);
            const object = asJsonObject(raw);
            return isErr(object)
              ? invalidFrame(knownId)
              : decodeEnvelope(
                  object.content,
                  era,
                );
          },
        ),
      );
