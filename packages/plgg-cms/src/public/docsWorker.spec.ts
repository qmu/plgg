import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isErr } from "plgg";
import {
  asJsonObject,
  type JsonObject,
} from "plgg-mcp";
import { bundleSkills } from "plgg-cms/content/Ingest/usecase/skillBundle";
import {
  test,
  check,
  all,
  toBe,
  toEqual,
} from "plgg-test";
import {
  docsWorker,
  publicRowsOf,
} from "plgg-cms/edge";

const row = {
  collection: "docs",
  path: "/guide",
  lang: "en",
  url: "https://example.test/guide",
  title: "Guide",
  description: "",
  headings: ["Guide"],
  body: "Columns open to the right.",
};

test("publicRowsOf keeps rows and drops anything else", () =>
  check(
    publicRowsOf([row, { path: 1 }, null]).length,
    toBe(1),
  ));

test("publicRowsOf reads a non-array as no rows", () =>
  check(publicRowsOf({}).length, toBe(0)));

const worker = docsWorker({
  name: "example",
  origin: "https://example.test",
  rows: [row],
});

const assets = {
  fetch: (): Promise<Response> =>
    Promise.resolve(new Response("page")),
};

test("docsWorker answers /mcp itself", async () =>
  check(
    (
      await worker.fetch(
        new Request("https://example.test/mcp", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "mcp-protocol-version": "2025-11-25",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/list",
          }),
        }),
        { ASSETS: assets },
      )
    ).status,
    toBe(200),
  ));

test("docsWorker hands every other path to the assets", async () =>
  check(
    await (
      await worker.fetch(
        new Request("https://example.test/guide"),
        { ASSETS: assets },
      )
    ).text(),
    toBe("page"),
  ));

const initializeServerInfo = async (
  title: string | undefined,
): Promise<unknown> => {
  const target = docsWorker({
    name: "example",
    ...(title === undefined ? {} : { title }),
    origin: "https://example.test",
    rows: [row],
  });
  const res = await target.fetch(
    new Request("https://example.test/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "mcp-protocol-version": "2025-06-18",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: {
            name: "spec",
            version: "1",
          },
        },
      }),
    }),
    { ASSETS: assets },
  );
  return JSON.parse(await res.text()).result
    .serverInfo;
};

test("docsWorker passes its title to the MCP serverInfo", async () =>
  check(
    await initializeServerInfo(
      "example Docs MCP",
    ),
    toEqual({
      name: "example",
      version: "1",
      title: "example Docs MCP",
    }),
  ));

test("docsWorker sends no title when none or a blank one is given", async () =>
  all([
    check(
      await initializeServerInfo(undefined),
      toEqual({ name: "example", version: "1" }),
    ),
    check(
      await initializeServerInfo(""),
      toEqual({ name: "example", version: "1" }),
    ),
  ]));

const origin = "https://example.test";
const modern = "2026-07-28";
const legacy = "2025-06-18";
const requestFor = (
  method: string,
  version: string,
  params: JsonObject = {},
) =>
  new Request(origin + "/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "mcp-protocol-version": version,
      ...(version === modern
        ? {
            "mcp-method": method,
            ...(method === "resources/read"
              ? { "mcp-name": String(params.uri) }
              : {}),
          }
        : {}),
    },
    body: JSON.stringify({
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
    }),
  });

const objectOf = (value: unknown): JsonObject => {
  const obj = asJsonObject(value);
  return isErr(obj) ? {} : obj.content;
};

const post =
  (target: ReturnType<typeof docsWorker>) =>
  async (
    method: string,
    version: string,
    params: JsonObject = {},
  ) => {
    const response = await target.fetch(
      requestFor(method, version, params),
      { ASSETS: assets },
    );
    return objectOf(
      objectOf(await response.json()).result,
    );
  };

const source =
  "---\r\nname: demo\r\ndescription: Test skill\r\n---\r\nRead the example.\r\n";
const example = "こんにちは\r\n";
const bundleFixture = () => {
  const root = mkdtempSync(
    join(tmpdir(), "docs-worker-"),
  );
  const dir = join(root, "demo");
  try {
    mkdirSync(dir);
    writeFileSync(join(dir, "SKILL.md"), source);
    writeFileSync(
      join(dir, "example.txt"),
      example,
    );
    return bundleSkills(root, "plgg");
  } finally {
    rmSync(root, {
      recursive: true,
      force: true,
    });
  }
};

test("docsWorker exposes an empty skill catalog by default", async () =>
  check(
    await post(worker)("skills/list", legacy),
    toEqual({
      resultType: "complete",
      cacheScope: "public",
      ttlMs: 300_000,
      skills: [],
    }),
  ));

test("docsWorker serves a built skill across both protocol eras and the returned text matches its manifest", async () => {
  const bundle = bundleFixture();
  if (isErr(bundle))
    return check(
      bundle.content,
      toBe("valid skill bundle"),
    );
  const call = post(
    docsWorker({
      name: "plgg",
      origin,
      rows: [row],
      skills: bundle.content,
    }),
  );
  const init = await call("initialize", legacy, {
    protocolVersion: legacy,
  });
  const listed = await call(
    "skills/list",
    legacy,
  );
  const skill = objectOf(
    Array.isArray(listed.skills)
      ? listed.skills[0]
      : {},
  );
  const uri = "skill://plgg/demo/SKILL.md";
  const read = await call(
    "resources/read",
    legacy,
    { uri },
  );
  const fetched = await call(
    "skills/get",
    modern,
    { uri },
  );
  const files = objectOf(fetched.skill).resources;
  const child = objectOf(
    Array.isArray(files) ? files[1] : {},
  );
  const resource = await call(
    "resources/read",
    modern,
    { uri: String(child.uri) },
  );
  const content = objectOf(
    Array.isArray(resource.contents)
      ? resource.contents[0]
      : {},
  );
  return all([
    check(init.protocolVersion, toBe(legacy)),
    check(
      init.capabilities,
      toEqual({
        tools: {},
        resources: {},
        extensions: {
          "io.modelcontextprotocol/skills": {},
        },
      }),
    ),
    check(listed.ttlMs, toBe(300_000)),
    check(listed.cacheScope, toBe("public")),
    check(skill.uri, toBe(uri)),
    check(
      read.contents,
      toEqual([
        {
          uri,
          mimeType: "text/markdown",
          text: source,
        },
      ]),
    ),
    check(fetched.skill, toEqual(skill)),
    check(fetched.resultType, toBe("complete")),
    check(fetched.ttlMs, toBe(300_000)),
    check(fetched.cacheScope, toBe("public")),
    check(
      child.uri,
      toBe("skill://plgg/demo/example.txt"),
    ),
    check(content.text, toBe(example)),
    check(
      child.digest,
      toBe(
        "sha256:" +
          createHash("sha256")
            .update(String(content.text))
            .digest("hex"),
      ),
    ),
  ]);
});

test("docsWorker rejects a malformed skill bundle on /mcp", async () => {
  const target = docsWorker({
    name: "plgg",
    origin,
    rows: [row],
    skills: [{}],
  });
  const response = await target.fetch(
    requestFor("skills/list", legacy),
    { ASSETS: assets },
  );
  return all([
    check(response.status, toBe(500)),
    check(
      await response.text(),
      toBe("Invalid skill bundle"),
    ),
  ]);
});
