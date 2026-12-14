import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import {
  err,
  isErr,
  isSome,
  ok,
  pipe,
} from "plgg";
import {
  type JsonObject,
  type ProtocolVersion,
  CLIENT_CAPABILITIES_META,
  MODERN_VERSION,
  PROTOCOL_VERSION_META,
  UI_EXTENSION,
  UI_RESOURCE_MIME_TYPE,
  asJsonObject,
  close,
  compileUriTemplate,
  connectInProcess,
  definePrompt,
  defineResource,
  defineResourceTemplate,
  defineServer,
  getPrompt,
  listPrompts,
  listResources,
  listResourceTemplates,
  parseFrame,
  readResource,
  uiAppResource,
  uiToolMeta,
  withAuthorization,
  withDefaultCache,
  withExtensions,
  withPrompt,
  withResource,
  withResourceTemplate,
  withUiExtension,
} from "plgg-mcp";
import { toMcpFetch } from "plgg-mcp/entrypoints/web";
import { registerLegacyResource } from "plgg-mcp/domain/model/Server";
import { resourceNotFound } from "plgg-mcp/domain/model/McpError";

const info = { name: "catalog", version: "1" };
const promptName = "greet";
const required = { name: "name", required: true };
const uriTemplate =
  "article://{collection}/{slug}";
const exactUri = "article://public/index";
const traceparent =
  "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01";
const trace = {
  traceparent,
  tracestate: "vendor=123",
  baggage: "region=west",
};

const greeting = definePrompt(
  { name: promptName, arguments: [required] },
  async (args, context) =>
    ok({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Hello ${args.name}`,
          },
        },
      ],
      _meta: {
        "example.org/seenTrace": context.trace,
      },
    }),
);
const hidden = definePrompt(
  { name: "hidden" },
  async () => ok({ messages: [] }),
);
const template = defineResourceTemplate(
  {
    uriTemplate,
    name: "article",
    mimeType: "text/plain",
  },
  async (vars, uri, context) =>
    vars.slug === "absent"
      ? err(resourceNotFound(context.version))
      : ok([
          {
            uri,
            text: `${vars.collection}|${vars.slug}`,
          },
        ]),
);
const privateTemplate = defineResourceTemplate(
  {
    uriTemplate: "private://{slug}",
    name: "private",
  },
  async (_vars, uri) =>
    ok([{ uri, text: "private" }]),
);

const catalog = () =>
  isErr(greeting) ||
  isErr(hidden) ||
  isErr(template) ||
  isErr(privateTemplate)
    ? err("catalog registration failed")
    : ok(
        pipe(
          defineServer(info),
          withPrompt(greeting.content),
          withPrompt(hidden.content),
          withResourceTemplate(template.content),
          withResourceTemplate(
            privateTemplate.content,
          ),
          withAuthorization((_context, target) =>
            target.kind === "prompt"
              ? target.name !== "hidden"
              : target.kind === "resourceTemplate"
                ? target.uriTemplate !==
                  "private://{slug}"
                : target.kind !== "resource" ||
                  target.uri !==
                    "article://public/denied",
          ),
          withDefaultCache({
            ttlMs: 1200,
            cacheScope: "private",
          }),
        ),
      );

const exerciseCatalog =
  (version: ProtocolVersion) => async () => {
    const server = catalog();
    if (isErr(server))
      return check(
        server.content,
        toBe("registered"),
      );
    const connected = await connectInProcess(
      server.content,
      { eraMode: version },
    );
    if (isErr(connected))
      return check(
        connected.content,
        toBe("connected"),
      );
    const client = connected.content;
    const prompts = await listPrompts()(client);
    const prompt = await getPrompt(
      promptName,
      { name: "Ada" },
      {
        trace,
        meta: {
          traceparent: "overridden",
          "example.org/extra": true,
        },
      },
    )(client);
    const hiddenPrompt =
      await getPrompt("hidden")(client);
    const missingArg =
      await getPrompt(promptName)(client);
    const resources =
      await listResources()(client);
    const templates =
      await listResourceTemplates()(client);
    const uri =
      "article://public/%E6%9D%B1%E4%BA%AC%2Fguide";
    const read = await readResource(uri)(client);
    const misses = await Promise.all(
      [
        "article://public/absent",
        "article://public/denied",
        "private://secret",
        "article://public/%FF",
        "article://public/a/b",
      ].map((target) =>
        readResource(target)(client),
      ),
    );
    await close(client);
    return all([
      check(
        client.peer.capabilities.prompts,
        toEqual({}),
      ),
      check(
        client.peer.capabilities.resources,
        toEqual({}),
      ),
      check(
        prompts.content,
        toEqual([
          {
            name: promptName,
            arguments: [required],
          },
        ]),
      ),
      check(
        isErr(prompt)
          ? prompt.content
          : prompt.content.messages,
        toEqual([
          {
            role: "user",
            content: {
              type: "text",
              text: "Hello Ada",
            },
          },
        ]),
      ),
      check(
        isErr(prompt)
          ? prompt.content
          : prompt.content["_meta"],
        toEqual({
          "example.org/seenTrace": trace,
          ...(version === MODERN_VERSION
            ? {
                "io.modelcontextprotocol/serverInfo":
                  info,
              }
            : {}),
        }),
      ),
      check(
        [hiddenPrompt, missingArg].map(
          (result) =>
            isErr(result) &&
            result.content.__tag ===
              "RemoteRpcError" &&
            result.content.content.code,
        ),
        toEqual([-32602, -32602]),
      ),
      check(resources.content, toEqual([])),
      check(
        templates.content,
        toEqual([
          {
            uriTemplate,
            name: "article",
            mimeType: "text/plain",
          },
        ]),
      ),
      check(
        read.content,
        toEqual([
          { uri, text: "public|東京/guide" },
        ]),
      ),
      check(
        misses.map(
          (result) =>
            isErr(result) &&
            result.content.__tag ===
              "RemoteRpcError" &&
            result.content.content.code,
        ),
        toEqual(
          misses.map(() =>
            version === MODERN_VERSION
              ? -32602
              : -32002,
          ),
        ),
      ),
    ]);
  };

test(
  "modern clients use the authorized optional catalog and trace metadata",
  exerciseCatalog(MODERN_VERSION),
);
test(
  "June clients use the same optional catalog and legacy resource errors",
  exerciseCatalog("2025-06-18"),
);
test(
  "November clients use the same optional catalog and legacy resource errors",
  exerciseCatalog("2025-11-25"),
);

const post = (
  method: string,
  params: JsonObject = {},
  headers: Readonly<Record<string, string>> = {},
) =>
  new Request("https://catalog.test/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "Mcp-Method": method,
      "MCP-Protocol-Version": MODERN_VERSION,
      ...headers,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          [PROTOCOL_VERSION_META]: MODERN_VERSION,
          [CLIENT_CAPABILITIES_META]: {},
        },
      },
    }),
  });

test("Fetch checks prompt name mirrors and emits modern catalog cache hints", async () => {
  const server = catalog();
  if (isErr(server))
    return check(
      server.content,
      toBe("registered"),
    );
  const route = toMcpFetch(server.content);
  const params = {
    name: promptName,
    arguments: { name: "Ada" },
  };
  const responses = await Promise.all([
    route(
      post("prompts/get", params, {
        "Mcp-Name": "wrong",
      }),
    ),
    route(
      post(
        "prompts/get",
        { ...params, arguments: { name: 7 } },
        { "Mcp-Name": promptName },
      ),
    ),
    route(
      post("prompts/get", params, {
        "Mcp-Name": promptName,
      }),
    ),
    route(post("prompts/list", { cursor: 7 })),
    route(post("prompts/list")),
    route(post("resources/templates/list")),
  ]);
  const frames = await Promise.all(
    responses.map(async (response) =>
      parseFrame(await response.text()),
    ),
  );
  return all([
    check(
      responses.map(({ status }) => status),
      toEqual([400, 400, 200, 400, 200, 200]),
    ),
    check(
      frames.map((frame) =>
        isErr(frame)
          ? frame.content
          : frame.content.__tag === "RpcFailure"
            ? frame.content.content.error.code
            : frame.content.__tag ===
                "RpcSuccess" && [
                frame.content.content.result
                  .resultType,
                frame.content.content.result
                  .ttlMs,
                frame.content.content.result
                  .cacheScope,
              ],
      ),
      toEqual([
        -32020,
        -32602,
        ["complete", undefined, undefined],
        -32602,
        ["complete", 1200, "private"],
        ["complete", 1200, "private"],
      ]),
    ),
  ]);
});

test("unregistered catalog methods stay disabled, and an exact URI wins", async () => {
  const empty = toMcpFetch(defineServer(info));
  const unsupported = await Promise.all(
    [
      "prompts/list",
      "resources/templates/list",
    ].map((method) => empty(post(method))),
  );
  const server = catalog();
  if (isErr(server))
    return check(
      server.content,
      toBe("registered"),
    );
  const route = toMcpFetch(
    withResource(
      defineResource(
        { uri: exactUri, name: "index" },
        async () =>
          ok({
            uri: exactUri,
            text: "exact index",
          }),
      ),
    )(server.content),
  );
  const exact = await route(
    post(
      "resources/read",
      { uri: exactUri },
      { "Mcp-Name": exactUri },
    ),
  );
  return all([
    check(
      unsupported.map(({ status }) => status),
      toEqual([404, 404]),
    ),
    check(exact.status, toBe(200)),
    check(
      (await exact.text()).includes(
        "exact index",
      ),
      toBe(true),
    ),
  ]);
});

test("simple URI templates decode values, require matching repeats and reject unsupported expressions", () => {
  const compiled = compileUriTemplate(
    "article://{__proto__}/{slug}.html?first={slug}",
  );
  if (isErr(compiled))
    return check(
      compiled.content,
      toBe("compiled"),
    );
  const match = compiled.content;
  const found = match(
    "article://library/a%2Fb.html?first=a%2fb",
  );
  return all([
    check(
      isSome(found) &&
        Object.entries(found.content),
      toEqual([
        ["__proto__", "library"],
        ["slug", "a/b"],
      ]),
    ),
    check(
      isSome(
        match(
          "article://library/test.html?first=wrong",
        ),
      ),
      toBe(false),
    ),
    check(
      isSome(
        match(
          "article://library/test.html?first=raw/slash",
        ),
      ),
      toBe(false),
    ),
    check(
      isErr(
        compileUriTemplate("article://{+path}"),
      ),
      toBe(true),
    ),
    check(
      isErr(
        compileUriTemplate("article://{a}{b}"),
      ),
      toBe(true),
    ),
    check(
      isErr(
        definePrompt(
          {
            name: "dup",
            arguments: [required, required],
          },
          async () => ok({ messages: [] }),
        ),
      ),
      toBe(true),
    ),
  ]);
});

test("Apps metadata reaches the resource content and the extension is opt-in", async () => {
  const uri = "ui://catalog/view";
  const ui = {
    csp: {
      resourceDomains: ["https://catalog.test"],
    },
    prefersBorder: true,
  };
  const resource = uiAppResource(
    {
      uri,
      name: "View",
      read: async () =>
        ok("<!doctype html><p>View</p>"),
    },
    ui,
  );
  const server = pipe(
    defineServer(info),
    withResource(
      registerLegacyResource(resource),
    ),
    withExtensions({ "example.org/extra": {} }),
    withUiExtension(),
  );
  const client = await connectInProcess(server);
  if (isErr(client))
    return check(
      client.content,
      toBe("connected"),
    );
  const listed = await listResources()(
    client.content,
  );
  const read = await readResource(uri)(
    client.content,
  );
  const content = isErr(read)
    ? read
    : asJsonObject(read.content[0]);
  await close(client.content);
  return all([
    check(
      uiToolMeta(uri, ["app"]),
      toEqual({
        ui: {
          resourceUri: uri,
          visibility: ["app"],
        },
      }),
    ),
    check(
      client.content.peer.capabilities.extensions,
      toEqual({
        "example.org/extra": {},
        [UI_EXTENSION]: {},
      }),
    ),
    check(
      isErr(listed)
        ? listed.content
        : listed.content[0]?._meta,
      toEqual({ ui }),
    ),
    check(
      content.content,
      toEqual({
        uri,
        mimeType: UI_RESOURCE_MIME_TYPE,
        text: "<!doctype html><p>View</p>",
        _meta: { ui },
      }),
    ),
  ]);
});
