import { isErr, isOk, some } from "plgg";
import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import { type JsonObject } from "plgg-mcp/domain/model/Json";
import { HEADER_MISMATCH } from "plgg-mcp/domain/model/McpError";
import {
  PROTOCOL_VERSION_META,
  CLIENT_CAPABILITIES_META,
} from "plgg-mcp/domain/model/Meta";
import { MODERN_VERSION } from "plgg-mcp/domain/model/ProtocolVersion";
import { rpcCall } from "plgg-mcp/domain/model/RpcMessage";
import {
  decodeHeaderSentinel,
  encodeHeaderSentinel,
} from "plgg-mcp/domain/usecase/base64Sentinel";
import { compileHeaderParameters } from "plgg-mcp/domain/usecase/headerParameters";
import {
  buildHeaderMirror,
  verifyHeaderMirror,
} from "plgg-mcp/domain/usecase/headerMirror";

test("header sentinel round-trips Unicode, whitespace, controls and sentinel literals once", () =>
  all([
    ...[
      "Hello, 世界",
      " padded ",
      "line1\nline2",
      "=?base64?YQ==?=",
      "\uFEFF",
      "",
      "hello, world",
    ].map((text) => {
      const encoded = encodeHeaderSentinel(text);
      const decoded = isOk(encoded)
        ? decodeHeaderSentinel(encoded.content)
        : encoded;
      return check(
        isOk(decoded) && decoded.content,
        toBe(text),
      );
    }),
    check(
      encodeHeaderSentinel("Hello, 世界").content,
      toBe("=?base64?SGVsbG8sIOS4lueVjA==?="),
    ),
    check(
      encodeHeaderSentinel("plain").content,
      toBe("plain"),
    ),
    check(
      isErr(encodeHeaderSentinel("\uD800")),
      toBe(true),
    ),
    ...[
      "invalid\n",
      " untrimmed",
      "日本語",
      "=?base64?YQ?=",
      "=?base64?YR==?=",
      "=?base64?/w==?=",
      "=?base64?YQ==\n?=",
    ].map((text) =>
      check(
        isErr(decodeHeaderSentinel(text)),
        toBe(true),
      ),
    ),
  ]));

const schema: JsonObject = {
  type: "object",
  properties: {
    region: {
      type: "string",
      "x-mcp-header": "Region",
    },
    nested: {
      type: "object",
      properties: {
        count: {
          type: "integer",
          "x-mcp-header": "Count",
        },
        active: {
          type: "boolean",
          "x-mcp-header": "Active",
        },
      },
    },
    ignored: {
      type: "string",
      default: {
        "x-mcp-header": "literal value",
      },
    },
  },
};

test("schema mirror plans bind only to unambiguous primitive properties", () => {
  const annotation = {
    type: "string",
    "x-mcp-header": "One",
  };
  return all([
    check(
      compileHeaderParameters(schema).content,
      toEqual([
        {
          name: "Region",
          path: ["region"],
          type: "string",
        },
        {
          name: "Count",
          path: ["nested", "count"],
          type: "integer",
        },
        {
          name: "Active",
          path: ["nested", "active"],
          type: "boolean",
        },
      ]),
    ),
    ...[
      annotation,
      {
        properties: {
          entry: {
            type: "number",
            "x-mcp-header": "One",
          },
        },
      },
      {
        properties: {
          entry: {
            type: "string",
            "x-mcp-header": true,
          },
        },
      },
      {
        properties: {
          entry: {
            type: "string",
            "x-mcp-header": "Name\r\n",
          },
        },
      },
      {
        properties: {
          entry: {
            type: "string",
            "x-mcp-header": "",
          },
        },
      },
      {
        properties: {
          one: annotation,
          two: {
            ...annotation,
            "x-mcp-header": "ONE",
          },
        },
      },
      {
        properties: {
          entry: {
            items: {
              properties: { nested: annotation },
            },
          },
        },
      },
      {
        properties: {
          entry: { allOf: [annotation] },
        },
      },
      {
        properties: {
          entry: { then: annotation },
        },
      },
      { $defs: { entry: annotation } },
    ].map((candidate) =>
      check(
        isErr(compileHeaderParameters(candidate)),
        toBe(true),
      ),
    ),
  ]);
});

const modernMeta = {
  [PROTOCOL_VERSION_META]: MODERN_VERSION,
  [CLIENT_CAPABILITIES_META]: {},
};

test("modern mirrors build and verify nested values, case, duplicates and omissions", () => {
  const compiled =
    compileHeaderParameters(schema);
  if (isErr(compiled))
    return check(isOk(compiled), toBe(true));
  const options: Parameters<
    typeof verifyHeaderMirror
  >[2] = {
    era: "modern",
    parameters: compiled.content,
  };
  const request = rpcCall(
    0,
    "tools/call",
    some({
      _meta: modernMeta,
      name: "read 日本語",
      arguments: {
        region: null,
        nested: { count: 42, active: false },
      },
    }),
  );
  const built = buildHeaderMirror(
    request,
    options,
  );
  if (isErr(built))
    return check(isOk(built), toBe(true));
  const lowerCase = Object.entries(
    built.content,
  ).map(([key, value]): [string, string] => [
    key.toLowerCase(),
    value,
  ]);
  const headerMismatch = (
    headers: Parameters<
      typeof verifyHeaderMirror
    >[0],
  ) => {
    const verified = verifyHeaderMirror(
      headers,
      request,
      options,
    );
    return check(
      isErr(verified) && verified.content.code,
      toBe(HEADER_MISMATCH),
    );
  };
  return all([
    check(
      built.content["Mcp-Param-Count"],
      toBe("42"),
    ),
    check(
      built.content["Mcp-Param-Active"],
      toBe("false"),
    ),
    check(
      Object.keys(built.content).includes(
        "Mcp-Param-Region",
      ),
      toBe(false),
    ),
    check(
      isOk(
        verifyHeaderMirror(
          lowerCase,
          request,
          options,
        ),
      ),
      toBe(true),
    ),
    check(
      isOk(
        verifyHeaderMirror(
          {
            ...built.content,
            "Mcp-Param-Count": "42.0",
            "Mcp-Param-Unknown": "ignored",
          },
          request,
          options,
        ),
      ),
      toBe(true),
    ),
    headerMismatch({
      ...built.content,
      "Mcp-Param-Count": "42.000000000000001",
    }),
    headerMismatch({
      ...built.content,
      "Mcp-Param-Active": "false, false",
    }),
    headerMismatch({
      ...built.content,
      "Mcp-Param-Region": "unexpected",
    }),
    headerMismatch({
      ...built.content,
      "Mcp-Name": "=?base64?/w==?=",
    }),
    headerMismatch({
      ...built.content,
      "MCP-Protocol-Version": "other",
    }),
    headerMismatch([
      ...lowerCase,
      ["MCP-Method", "tools/call"],
    ]),
    headerMismatch(
      lowerCase.filter(
        ([key]) => key !== "mcp-param-count",
      ),
    ),
    check(
      isErr(
        buildHeaderMirror(
          rpcCall(
            1,
            "tools/call",
            some({
              _meta: modernMeta,
              name: "read",
              arguments: {
                nested: {
                  count: 9007199254740992,
                },
              },
            }),
          ),
          options,
        ),
      ),
      toBe(true),
    ),
  ]);
});

test("resource and prompt mirrors select their exact target fields", () => {
  const resource = rpcCall(
    0,
    "resources/read",
    some({
      _meta: modernMeta,
      uri: "ui://流れ",
      name: "ignore",
    }),
  );
  const prompt = rpcCall(
    1,
    "prompts/get",
    some({ _meta: modernMeta, name: "sample" }),
  );
  const list = rpcCall(
    2,
    "tools/list",
    some({ _meta: modernMeta }),
  );
  return all([
    check(
      buildHeaderMirror(resource).content,
      toEqual({
        "MCP-Protocol-Version": MODERN_VERSION,
        "Mcp-Method": "resources/read",
        "Mcp-Name":
          encodeHeaderSentinel("ui://流れ")
            .content,
      }),
    ),
    check(
      buildHeaderMirror(prompt).content,
      toEqual({
        "MCP-Protocol-Version": MODERN_VERSION,
        "Mcp-Method": "prompts/get",
        "Mcp-Name": "sample",
      }),
    ),
    check(
      isErr(
        verifyHeaderMirror(
          {
            "MCP-Protocol-Version":
              MODERN_VERSION,
            "Mcp-Method": "tools/list",
            "Mcp-Name": "extra",
          },
          list,
        ),
      ),
      toBe(true),
    ),
    check(
      isErr(
        buildHeaderMirror(
          rpcCall(3, "server/discover"),
        ),
      ),
      toBe(true),
    ),
  ]);
});

test("legacy mirror accepts corpd's pinned June initialize and hrns's headerless initialize", () => {
  const june = rpcCall(
    1,
    "initialize",
    some({ protocolVersion: "2025-06-18" }),
  );
  const november = rpcCall(
    1,
    "initialize",
    some({ protocolVersion: "2025-11-25" }),
  );
  const list = rpcCall(3, "tools/list");
  return all([
    check(
      buildHeaderMirror(june, {
        era: "legacy",
        version: "2025-06-18",
        sendInitializeVersion: true,
      }).content,
      toEqual({
        "MCP-Protocol-Version": "2025-06-18",
      }),
    ),
    check(
      buildHeaderMirror(november, {
        era: "legacy",
        version: "2025-11-25",
      }).content,
      toEqual({}),
    ),
    check(
      isOk(
        verifyHeaderMirror({}, november, {
          era: "legacy",
          version: "2025-11-25",
        }),
      ),
      toBe(true),
    ),
    check(
      isOk(
        verifyHeaderMirror(
          {
            "MCP-Protocol-Version": "2025-06-18",
          },
          june,
          {
            era: "legacy",
            version: "2025-06-18",
          },
        ),
      ),
      toBe(true),
    ),
    check(
      isErr(
        verifyHeaderMirror(
          {
            "MCP-Protocol-Version": "2025-11-25",
          },
          june,
          {
            era: "legacy",
            version: "2025-11-25",
          },
        ),
      ),
      toBe(true),
    ),
    check(
      isOk(
        verifyHeaderMirror(
          {
            "mcp-protocol-version": "2025-06-18",
          },
          list,
          {
            era: "legacy",
            version: "2025-06-18",
          },
        ),
      ),
      toBe(true),
    ),
    check(
      isErr(
        verifyHeaderMirror({}, list, {
          era: "legacy",
          version: "2025-06-18",
        }),
      ),
      toBe(true),
    ),
  ]);
});
