import {
  type Result,
  isErr,
  isNone,
  isOk,
  none,
  some,
} from "plgg";
import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import {
  INVALID_PARAMS,
  INVALID_REQUEST,
  PARSE_ERROR,
} from "plgg-mcp/Rpc";
import {
  rpcCall,
  rpcFailure,
  rpcNotification,
  rpcSuccess,
  wireError,
} from "plgg-mcp/domain/model/RpcMessage";
import { parseFrame } from "plgg-mcp/domain/usecase/parseFrame";
import { serializeFrame } from "plgg-mcp/domain/usecase/serializeFrame";

test("the wire codec round-trips all four envelopes", () =>
  all(
    [
      rpcCall(
        1,
        "tools/call",
        some({
          name: "lookup",
          arguments: { id: "1" },
        }),
      ),
      rpcNotification(
        "notifications/initialized",
      ),
      rpcSuccess("1", {
        structuredContent: null,
        resultType: "complete",
      }),
      rpcFailure(
        some("1"),
        wireError(
          -90000,
          "Peer error",
          some(null),
        ),
      ),
      rpcFailure(
        none(),
        wireError(PARSE_ERROR, "Invalid JSON"),
      ),
    ].map((message) => {
      const wire = serializeFrame(message);
      return check(
        isOk(wire)
          ? parseFrame(wire.content)
          : wire,
        toEqual({
          __tag: "Ok",
          content: message,
        }),
      );
    }),
  ));

test("unknown error ids are omitted on modern wire and null on legacy wire", () => {
  const error = rpcFailure(
    none(),
    wireError(INVALID_REQUEST, "Invalid JSON"),
  );
  const modern = serializeFrame(error);
  const legacy = serializeFrame(error, "legacy");
  return all([
    check(
      isOk(modern) &&
        !modern.content.includes('"id"'),
      toBe(true),
    ),
    check(
      isOk(legacy) &&
        legacy.content.includes('"id":null'),
      toBe(true),
    ),
    check(
      isOk(modern) &&
        isErr(
          parseFrame(modern.content, "legacy"),
        ),
      toBe(true),
    ),
    check(
      isOk(legacy) &&
        isErr(
          parseFrame(legacy.content, "modern"),
        ),
      toBe(true),
    ),
    check(
      isOk(legacy) &&
        isOk(parseFrame(legacy.content)),
      toBe(true),
    ),
  ]);
});

const errorCode = (
  value: Result<unknown, { code: number }>,
): number =>
  isErr(value) ? value.content.code : 0;

test("strict envelopes reject batches, malformed ids and mixed branches", () =>
  all([
    ...[
      '[{"jsonrpc":"2.0","method":"ping"}]',
      '{"jsonrpc":"2.0","id":null,"method":"ping"}',
      '{"jsonrpc":"2.0","id":1.1,"method":"ping"}',
      '{"jsonrpc":"2.0","id":9007199254740992,"method":"ping"}',
      '{"jsonrpc":"2.0","id":true,"method":"ping"}',
      '{"jsonrpc":"2.0","id":1,"method":"ping","result":{}}',
      '{"jsonrpc":"2.0","id":1,"result":{},"error":{"code":-32600,"message":"invalid"}}',
      '{"jsonrpc":"2.0","id":1}',
      '{"jsonrpc":"2.0","result":{}}',
      '{"jsonrpc":"2.0","id":1,"result":null}',
      '{"jsonrpc":"2.0","id":1,"error":{"code":-1.5,"message":"invalid"}}',
      '{"jsonrpc":"2.0","id":1,"error":{"code":-1,"message":null}}',
    ].map((frame) =>
      check(
        errorCode(parseFrame(frame)),
        toBe(INVALID_REQUEST),
      ),
    ),
    check(
      errorCode(parseFrame("broken JSON")),
      toBe(PARSE_ERROR),
    ),
    check(
      errorCode(
        parseFrame(
          '{"jsonrpc":"2.0","id":1,"method":"ping","params":[]}',
        ),
      ),
      toBe(INVALID_PARAMS),
    ),
    check(
      isErr(serializeFrame(rpcCall(1.5, "ping"))),
      toBe(true),
    ),
    check(
      isErr(
        serializeFrame(
          rpcFailure(
            none(),
            wireError(1.5, "bad code"),
          ),
        ),
      ),
      toBe(true),
    ),
  ]));

test("duplicate decoded keys are rejected and only an unambiguous id survives", () => {
  const nested = parseFrame(
    '{"jsonrpc":"2.0","id":7,"method":"ping","params":{"key":1,"k\\u0065y":2}}',
  );
  const root = parseFrame(
    '{"jsonrpc":"2.0","id":7,"i\\u0064":8,"method":"ping"}',
  );
  return all([
    check(
      isErr(nested) && nested.content.id,
      toEqual(some(7)),
    ),
    check(
      isErr(root) && isNone(root.content.id),
      toBe(true),
    ),
    check(
      isOk(
        parseFrame(
          '{"jsonrpc":"2.0","id":7,"method":"ping","params":{"a":{"key":1},"b":[{"key":2}]}}',
        ),
      ),
      toBe(true),
    ),
  ]);
});

test("wire integer checks precede rounding of request ids and error codes", () => {
  const id = parseFrame(
    '{"jsonrpc":"2.0","id":42.000000000000001,"method":"ping"}',
  );
  const code = parseFrame(
    '{"jsonrpc":"2.0","id":7,"error":{"code":-32022.000000000001,"message":"invalid"}}',
  );
  return all([
    check(
      isErr(id) && isNone(id.content.id),
      toBe(true),
    ),
    check(
      isErr(code) && code.content.id,
      toEqual(some(7)),
    ),
    check(
      isOk(
        parseFrame(
          '{"jsonrpc":"2.0","id":4.20e1,"method":"ping","params":{"n":42.000000000000001}}',
        ),
      ),
      toBe(true),
    ),
    check(
      isErr(
        parseFrame(
          '{"jsonrpc":"2.0","id":1e-999,"method":"ping"}',
        ),
      ),
      toBe(true),
    ),
  ]);
});
