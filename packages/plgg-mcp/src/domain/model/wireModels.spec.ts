import {
  isErr,
  isNone,
  isOk,
  match,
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
  asJsonObject,
  asJsonValue,
} from "plgg-mcp/domain/model/Json";
import {
  asCachePolicy,
  cachePolicy,
  defaultCachePolicy,
} from "plgg-mcp/domain/model/CachePolicy";
import {
  asClientCapabilities,
  asExtensions,
  asServerCapabilities,
} from "plgg-mcp/domain/model/Capabilities";
import {
  asContentBlock,
  asCallToolResult,
  asResourceContents,
} from "plgg-mcp/domain/model/Content";
import {
  missingRequiredClientCapability,
  resourceNotFound,
  unsupportedProtocolVersion,
} from "plgg-mcp/domain/model/McpError";
import {
  asRequestMeta,
  asResultServerInfo,
  asResultType,
  CLIENT_CAPABILITIES_META,
  CLIENT_INFO_META,
  LOG_LEVEL_META,
  PROTOCOL_VERSION_META,
  SERVER_INFO_META,
} from "plgg-mcp/domain/model/Meta";
import {
  asProtocolVersion,
  legacyEra$,
  modernEra$,
  MODERN_VERSION,
  protocolEra,
  SUPPORTED_VERSIONS,
} from "plgg-mcp/domain/model/ProtocolVersion";

test("JSON preserves own hostile keys and rejects values that cannot round-trip", () => {
  const wire =
    '{"__proto__":{"constructor":"value"},"content":null,"values":[1,true,"text"]}';
  const object = asJsonObject(JSON.parse(wire));
  const cycle = {
    get next() {
      return cycle;
    },
  };
  return all([
    check(
      isOk(object) &&
        JSON.stringify(object.content),
      toBe(wire),
    ),
    ...[
      new Date(),
      Infinity,
      undefined,
      [undefined],
      cycle,
      {
        get broken() {
          return JSON.parse("bad");
        },
      },
    ].map((value) =>
      check(
        isErr(asJsonValue(value)),
        toBe(true),
      ),
    ),
    check(
      isErr(asJsonObject([null])),
      toBe(true),
    ),
  ]);
});

test("revision selection and errors preserve exact wire versions", () =>
  all([
    ...SUPPORTED_VERSIONS.map((version) =>
      check(
        isOk(asProtocolVersion(version)),
        toBe(true),
      ),
    ),
    check(
      isErr(asProtocolVersion("2025-03-26")),
      toBe(true),
    ),
    check(
      match(protocolEra("2025-06-18"))(
        [modernEra$(), () => false],
        [legacyEra$(), () => true],
      ),
      toBe(true),
    ),
    check(
      resourceNotFound(MODERN_VERSION).code,
      toBe(-32602),
    ),
    check(
      resourceNotFound("2025-06-18").code,
      toBe(-32002),
    ),
    check(
      unsupportedProtocolVersion("future").data,
      toEqual(
        some({
          requested: "future",
          supported: SUPPORTED_VERSIONS,
        }),
      ),
    ),
    check(
      missingRequiredClientCapability({
        elicitation: {},
      }).data,
      toEqual(
        some({
          requiredCapabilities: {
            elicitation: {},
          },
        }),
      ),
    ),
  ]));

test("metadata preserves advisory identity and unknown keys and requires modern capabilities", () => {
  const identity = {
    name: "test",
    version: "1",
    title: "Display",
  };
  const raw = {
    [PROTOCOL_VERSION_META]: "future",
    [CLIENT_CAPABILITIES_META]: {
      extensions: {
        "io.modelcontextprotocol/ui": {},
      },
    },
    [CLIENT_INFO_META]: identity,
    [LOG_LEVEL_META]: "debug",
    progressToken: 0,
    "com.example/key": ["extra"],
  };
  const decoded = asRequestMeta(raw);
  return all([
    check(
      isOk(decoded) && decoded.content.raw,
      toEqual(raw),
    ),
    check(
      isOk(decoded) && decoded.content.clientInfo,
      toEqual(some(identity)),
    ),
    check(
      isErr(
        asRequestMeta({
          [PROTOCOL_VERSION_META]: MODERN_VERSION,
        }),
      ),
      toBe(true),
    ),
    check(
      isErr(
        asRequestMeta({
          ...raw,
          [LOG_LEVEL_META]: "other",
        }),
      ),
      toBe(true),
    ),
    check(
      isErr(
        asRequestMeta({
          ...raw,
          [CLIENT_CAPABILITIES_META]: [],
        }),
      ),
      toBe(true),
    ),
    check(
      asResultServerInfo({
        [SERVER_INFO_META]: identity,
      }).content,
      toEqual(some(identity)),
    ),
    check(
      isOk(
        asClientCapabilities({
          sampling: { tools: {} },
          roots: { listChanged: false },
        }),
      ),
      toBe(true),
    ),
    check(
      isErr(
        asClientCapabilities({
          sampling: { tools: true },
        }),
      ),
      toBe(true),
    ),
    check(
      isOk(
        asServerCapabilities({
          tools: { listChanged: false },
          future: {},
        }),
      ),
      toBe(true),
    ),
    check(
      isErr(
        asServerCapabilities({
          tools: { listChanged: "yes" },
        }),
      ),
      toBe(true),
    ),
    check(
      isErr(asExtensions({ ui: {} })),
      toBe(true),
    ),
    check(
      isErr(
        asExtensions({
          "io.modelcontextprotocol/ui": true,
        }),
      ),
      toBe(true),
    ),
  ]);
});

test("result tags and caching have legacy defaults and reject malformed values", () =>
  all([
    check(
      asResultType({}).content,
      toBe("complete"),
    ),
    check(
      asResultType({
        resultType: "input_required",
      }).content,
      toBe("input_required"),
    ),
    check(
      isErr(
        asResultType({ resultType: "future" }),
      ),
      toBe(true),
    ),
    check(
      isErr(asResultType({ resultType: null })),
      toBe(true),
    ),
    check(
      asCachePolicy({}).content,
      toEqual(defaultCachePolicy),
    ),
    check(
      asCachePolicy({
        ttlMs: -5,
        cacheScope: "public",
      }).content,
      toEqual({ ttlMs: 0, cacheScope: "public" }),
    ),
    check(
      isErr(cachePolicy(-1, "private")),
      toBe(true),
    ),
    check(
      isErr(asCachePolicy({ cacheScope: null })),
      toBe(true),
    ),
    check(
      isErr(asCachePolicy({ ttlMs: 0.5 })),
      toBe(true),
    ),
  ]));

test("all five content blocks and both resource bodies decode with metadata", () => {
  const text = {
    uri: "file:///guide",
    text: "Guide",
  };
  const blob = {
    uri: "file:///icon",
    mimeType: "image/png",
    blob: "YQ==",
  };
  const blocks = [
    {
      type: "text",
      text: "hello",
      annotations: {
        audience: ["user"],
        priority: 0.5,
      },
      _meta: { extra: true },
    },
    {
      type: "image",
      data: "YQ==",
      mimeType: "image/png",
    },
    {
      type: "audio",
      data: "YQ==",
      mimeType: "audio/wav",
    },
    {
      type: "resource_link",
      uri: text.uri,
      name: "Guide",
      size: 5,
      icons: [{ src: blob.uri }],
    },
    { type: "resource", resource: blob },
    { type: "resource", resource: text },
  ];
  return all([
    ...blocks.map((block) =>
      check(
        asContentBlock(block).content,
        toEqual(block),
      ),
    ),
    check(
      asResourceContents(text).content,
      toEqual(text),
    ),
    check(
      isErr(
        asResourceContents({
          ...text,
          blob: blob.blob,
        }),
      ),
      toBe(true),
    ),
    check(
      isErr(
        asContentBlock({
          type: "image",
          data: "abc",
          mimeType: "image/png",
        }),
      ),
      toBe(true),
    ),
    check(
      isErr(
        asContentBlock({
          type: "text",
          text: "x",
          annotations: { priority: 2 },
        }),
      ),
      toBe(true),
    ),
    check(
      isErr(asContentBlock({ type: "future" })),
      toBe(true),
    ),
  ]);
});

test("tool results distinguish explicit null, absence and tool-level failure", () => {
  const modern = asCallToolResult(MODERN_VERSION);
  const legacy = asCallToolResult("2025-11-25");
  const failure = modern({
    content: [],
    isError: true,
    structuredContent: null,
    _meta: { issue: true },
  });
  const absent = modern({ content: [] });
  return all([
    check(
      isOk(failure) && failure.content,
      toEqual({
        content: [],
        isError: true,
        structuredContent: some(null),
        meta: some({ issue: true }),
      }),
    ),
    check(
      isOk(absent) &&
        !absent.content.isError &&
        isNone(absent.content.structuredContent),
      toBe(true),
    ),
    check(
      isOk(
        modern({
          content: [],
          structuredContent: [1, true],
        }),
      ),
      toBe(true),
    ),
    check(
      isErr(
        legacy({
          content: [],
          structuredContent: null,
        }),
      ),
      toBe(true),
    ),
    check(
      isOk(
        legacy({
          content: [],
          structuredContent: { value: 1 },
        }),
      ),
      toBe(true),
    ),
  ]);
});
