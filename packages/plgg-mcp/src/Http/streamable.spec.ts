import { dispatchMcp } from "plgg-mcp/Mcp/usecase/dispatchMcp";
import {
  defineServer,
  withSkills,
  withAuthorization,
} from "plgg-mcp/domain/model/Server";
import { rpcCall } from "plgg-mcp/domain/model/RpcMessage";
import {
  planRequest,
  executeAsync,
} from "plgg-mcp/domain/usecase/serverDispatch";
import {
  err,
  ok,
  isErr,
  some,
  none,
  pipe,
} from "plgg";
import {
  test,
  check,
  toBe,
  all,
  toEqual,
} from "plgg-test";
import { asJsonObject } from "plgg-mcp/domain/model/Json";
import {
  type DispatchHttpOptions,
  dispatchHttp,
} from "plgg-mcp/Http/streamable";
test("modern version and method validation precede dispatch; legacy initialization remains available", () => {
  const modern = "2026-07-28";
  const method = "server/discover";
  const headers = {
    "mcp-protocol-version": modern,
    "mcp-method": method,
  };
  const frame = {
    jsonrpc: "2.0",
    id: 42,
    method,
    params: {
      _meta: {
        "io.modelcontextprotocol/protocolVersion":
          modern,
      },
    },
  };
  const run = (
    h: Record<string, string>,
    f: unknown,
  ) =>
    dispatchHttp(
      h,
      f,
      [],
      () => err("Unavailable"),
      "trace",
    );
  const unavailable = run(
    {
      ...headers,
      "mcp-protocol-version": "future",
    },
    frame,
  );
  const missing = run(
    { ...headers, "mcp-method": "no-method" },
    { ...frame, method: "no-method" },
  );
  return check(
    run(headers, frame).status === 200 &&
      run(
        {
          ...headers,
          "mcp-method": "tools/list",
        },
        frame,
      ).status === 400 &&
      unavailable.status === 400 &&
      JSON.stringify(unavailable.body).includes(
        "-32020",
      ) &&
      missing.status === 404 &&
      JSON.stringify(missing.body).includes(
        "-32601",
      ) &&
      run(
        {},
        {
          ...frame,
          method: "initialize",
          params: {
            protocolVersion: "2025-11-25",
          },
        },
      ).status === 200,
    toBe(true),
  );
});

test("tool name metadata must match and invocation errors carry a trace ID", () => {
  const version = "2026-07-28",
    method = "tools/call",
    frame = {
      id: "a",
      jsonrpc: "2.0",
      method,
      params: {
        name: "read",
        _meta: {
          "io.modelcontextprotocol/protocolVersion":
            version,
        },
      },
    };
  const headers = {
    "mcp-method": method,
    "mcp-protocol-version": version,
  };
  const rejected = dispatchHttp(
    { ...headers, "mcp-name": "other" },
    frame,
    [{ name: "read" }],
    () => err("invalid"),
    "trace",
  );
  const internal = dispatchHttp(
    { ...headers, "mcp-name": "read" },
    frame,
    [{ name: "read" }],
    () => {
      JSON.parse("private database error");
      return err("invalid");
    },
    "trace",
  );
  return check(
    rejected.status === 400 &&
      internal.status === 500 &&
      JSON.stringify(internal.body).includes(
        "trace",
      ) &&
      !JSON.stringify(internal.body).includes(
        "private",
      ),
    toBe(true),
  );
});
test("initialize echoes supported June offers and proposes November only for unsupported headerless offers", () => {
  const run = (
    h: Record<string, string>,
    version: string,
  ) =>
    dispatchHttp(
      h,
      {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: { protocolVersion: version },
      },
      [],
      () => err("Unavailable"),
      "trace",
    );
  const versionOf = (
    reply: ReturnType<typeof run>,
  ) => {
    const body = asJsonObject(reply.body);
    const result = isErr(body)
      ? body
      : asJsonObject(body.content.result);
    return isErr(result)
      ? undefined
      : result.content.protocolVersion;
  };
  const headerless = run({}, "2025-06-18");
  const pinned = run(
    { "MCP-Protocol-Version": "2025-06-18" },
    "2025-06-18",
  );
  const unknown = run({}, "2024-11-05");
  const unknownPinned = run(
    { "Mcp-Protocol-Version": "2024-11-05" },
    "2024-11-05",
  );
  return check(
    headerless.status === 200 &&
      versionOf(headerless) === "2025-06-18" &&
      pinned.status === 200 &&
      versionOf(pinned) === "2025-06-18" &&
      unknown.status === 200 &&
      versionOf(unknown) === "2025-11-25" &&
      unknownPinned.status === 400 &&
      JSON.stringify(unknownPinned.body).includes(
        "-32022",
      ),
    toBe(true),
  );
});

const legacy = "2025-06-18";
const modern = "2026-07-28";
const info = { name: "docs", version: "1" };
const base = "skill://docs/example/";
const main = {
  uri: base + "SKILL.md",
  mimeType: "text/markdown",
  digest:
    "sha256:00d60e31a4e6b8344d4201f25a6a7dee770713107f6d097abb01559d32b17f26",
  size: 3,
  text: "Run",
};
const child = {
  ...main,
  uri: base + "files/a.txt",
  mimeType: "text/plain",
  text: "ABC",
  digest:
    "sha256:b5d4045c3f466fa91fe2cc6abe79232a1a57cdf104f7a26e716e0a1e2789df78",
};
const skill = {
  uri: main.uri,
  frontmatter: {
    name: "example",
    description: "Demo",
  },
  files: [main, child],
};
const descriptor = {
  uri: main.uri,
  frontmatter: skill.frontmatter,
  resources: skill.files.map(
    ({ uri, digest, size }) => ({
      uri,
      digest,
      size,
    }),
  ),
};
const call = (
  method: string,
  params: Record<string, unknown> = {},
  options: DispatchHttpOptions = {
    skills: [skill],
  },
  version = legacy,
  headers: Record<string, string> = {},
) => {
  const reply = dispatchHttp(
    {
      "mcp-protocol-version": version,
      ...(version === modern
        ? {
            "mcp-method": method,
            ...(method === "resources/read"
              ? { "mcp-name": String(params.uri) }
              : {}),
          }
        : {}),
      ...headers,
    },
    {
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        ...(version === modern
          ? {
              _meta: {
                "io.modelcontextprotocol/protocolVersion":
                  modern,
              },
            }
          : {}),
      },
    },
    [],
    () => err("unused"),
    "trace",
    info,
    options,
  );
  const body = asJsonObject(reply.body);
  const field = (key: string) => {
    const value = isErr(body)
      ? body
      : asJsonObject(body.content[key]);
    return isErr(value) ? {} : value.content;
  };
  return {
    status: reply.status,
    result: field("result"),
    error: field("error"),
  };
};

test("initialize omits resources and extensions without withSkills", async () => {
  const server = defineServer(info);
  const request = rpcCall(
    1,
    "initialize",
    some({ protocolVersion: legacy }),
  );
  const plan = planRequest(
    server,
    legacy,
    request,
    {
      principal: none(),
      signal: new AbortController().signal,
    },
  );
  const reply = await executeAsync(
    server,
    legacy,
    request,
    plan,
  );
  return check(
    reply.__tag === "RpcSuccess" &&
      reply.content.result.capabilities,
    toEqual({ tools: {} }),
  );
});

test("an opted-in empty catalog advertises skills in both eras", () => {
  const options = { skills: [] };
  const expected = {
    tools: {},
    resources: {},
    extensions: {
      "io.modelcontextprotocol/skills": {},
    },
  };
  return all([
    check(
      call(
        "initialize",
        { protocolVersion: legacy },
        options,
      ).result.capabilities,
      toEqual(expected),
    ),
    check(
      call("server/discover", {}, options, modern)
        .result.capabilities,
      toEqual(expected),
    ),
    check(
      call("skills/list", {}, options).result
        .skills,
      toEqual([]),
    ),
    check(
      call("resources/list", {}, options).result
        .resources,
      toEqual([]),
    ),
    check(
      call(
        "initialize",
        { protocolVersion: legacy },
        {},
      ).result.capabilities,
      toEqual({ tools: {} }),
    ),
    check(
      [
        "skills/list",
        "skills/get",
        "resources/list",
      ].every(
        (method) =>
          call(method, {}, {}).error.code ===
          -32601,
      ),
      toBe(true),
    ),
  ]);
});

test("skills list and get carry static manifests and private cache defaults", () => {
  const fields = {
    resultType: "complete",
    ttlMs: 0,
    cacheScope: "private",
  };
  const other = {
    ...skill,
    uri: "skill://docs/z/SKILL.md",
    frontmatter: {
      ...skill.frontmatter,
      name: "z",
    },
  };
  const last = {
    ...other,
    files: [{ ...main, uri: other.uri }],
  };
  return all([
    check(
      call(
        "skills/list",
        {},
        { skills: [last, skill] },
      ).result,
      toEqual({
        ...fields,
        skills: [
          descriptor,
          {
            uri: last.uri,
            frontmatter: last.frontmatter,
            resources: [
              {
                uri: last.uri,
                size: 3,
                digest: main.digest,
              },
            ],
          },
        ],
      }),
    ),
    check(
      call("skills/get", { uri: main.uri })
        .result,
      toEqual({ ...fields, skill: descriptor }),
    ),
    check(
      call(
        "skills/get",
        { uri: main.uri },
        { skills: [skill] },
        modern,
      ).result,
      toEqual({
        ...fields,
        skill: descriptor,
        _meta: {
          "io.modelcontextprotocol/serverInfo":
            info,
        },
      }),
    ),
  ]);
});

test("ordinary resources expose entry metadata and exact file text", () =>
  all([
    check(
      call("resources/list").result.resources,
      toEqual([
        {
          uri: main.uri,
          ...skill.frontmatter,
          mimeType: main.mimeType,
        },
        {
          uri: child.uri,
          name: "example/files/a.txt",
          mimeType: child.mimeType,
        },
      ]),
    ),
    ...[main, child].map(
      ({ uri, mimeType, text }) =>
        check(
          call("resources/read", { uri }).result
            .contents,
          toEqual([{ uri, mimeType, text }]),
        ),
    ),
  ]));

test("unknown skills, non-entry files, and all supplied cursors fail with invalid params", () =>
  check(
    [
      {},
      { uri: 1 },
      { uri: child.uri },
      { uri: base + "missing" },
    ].every(
      (params) =>
        call("skills/get", params).error.code ===
        -32602,
    ) &&
      ["", "next", 0, null].every(
        (cursor) =>
          call("skills/list", { cursor }).error
            .code === -32602,
      ) &&
      call("resources/read", {
        uri: base + "missing",
      }).error.code === -32602 &&
      call("resources/read", {
        uri: "docs://missing",
      }).error.code === -32002,
    toBe(true),
  ));

test("modern skills still require matching HTTP mirrors", () =>
  check(
    [
      { "mcp-method": "tools/list" },
      { "mcp-protocol-version": legacy },
    ].every((headers) => {
      const reply = call(
        "skills/list",
        {},
        { skills: [] },
        modern,
        headers,
      );
      return (
        reply.status === 400 &&
        reply.error.code === -32020
      );
    }),
    toBe(true),
  ));

test("modern metadata alone cannot bypass HTTP header validation", () => {
  const reply = dispatchHttp(
    {},
    {
      jsonrpc: "2.0",
      id: 1,
      method: "skills/list",
      params: {
        _meta: {
          "io.modelcontextprotocol/protocolVersion":
            modern,
        },
      },
    },
    [],
    () => err("unused"),
    "trace",
    info,
    { skills: [] },
  );
  return check(
    reply.status === 400 &&
      JSON.stringify(reply.body).includes(
        "-32020",
      ),
    toBe(true),
  );
});

test("an explicit resource takes precedence over a bundled file", async () => {
  const { uri, mimeType } = child;
  const dispatch = dispatchMcp(
    [],
    info,
    [
      {
        uri,
        mimeType,
        name: "custom",
        read: async () => ok("override"),
      },
    ],
    [skill],
  );
  const reply = await dispatch({
    id: some(1),
    method: "resources/read",
    params: { uri },
  });
  return check(
    reply.__tag === "RpcOk" &&
      reply.content.value,
    toEqual({
      contents: [
        { uri, mimeType, text: "override" },
      ],
    }),
  );
});

test("async dispatch also reads bundled text", async () => {
  const reply = await dispatchMcp(
    [],
    info,
    [],
    [skill],
  )({
    id: some(1),
    method: "resources/read",
    params: { uri: child.uri },
  });
  return check(
    reply.__tag === "RpcOk" &&
      reply.content.value,
    toEqual({
      contents: [
        {
          uri: child.uri,
          mimeType: child.mimeType,
          text: child.text,
        },
      ],
    }),
  );
});

test("a denied file is absent from resources and cannot leak via a manifest", async () => {
  const server = pipe(
    defineServer(info),
    withSkills([skill]),
    withAuthorization(
      (_, target) =>
        target.kind !== "resource" ||
        target.uri !== child.uri,
    ),
  );
  const run = async (
    method: string,
    uri: string,
  ) => {
    const request = rpcCall(
      1,
      method,
      some({ uri }),
    );
    const plan = planRequest(
      server,
      legacy,
      request,
      {
        principal: none(),
        signal: new AbortController().signal,
      },
    );
    const reply = await executeAsync(
      server,
      legacy,
      request,
      plan,
    );
    return reply.__tag === "RpcSuccess"
      ? reply.content.result
      : reply.content.error.code;
  };
  return all([
    check(
      await run("skills/list", ""),
      toEqual({
        skills: [],
        resultType: "complete",
        ttlMs: 0,
        cacheScope: "private",
      }),
    ),
    check(
      await run("skills/get", skill.uri),
      toBe(-32602),
    ),
    check(
      await run("resources/read", child.uri),
      toBe(-32602),
    ),
    check(
      await run("resources/list", ""),
      toEqual({
        resources: [
          {
            uri: main.uri,
            ...skill.frontmatter,
            mimeType: main.mimeType,
          },
        ],
      }),
    ),
  ]);
});
