import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  test,
  check,
  toBe,
  toEqual,
  all,
} from "plgg-test";
import { build, loadConfig } from "plggpress";
import { edgeBundle } from "plgg-cms/content/Ingest/usecase/edgeBundle";
import {
  docsWorker,
  publicBundleOf,
} from "plgg-cms/edge";
import { object } from "plgg-cms/public/dataBundle";

test("pricing build to edge JSON-RPC, including a docs-free corpus", async () => {
  const root = join(
    process.cwd(),
    "../plggpress/fixtures/pricing",
  );
  const config = await loadConfig(
    join(root, "site.config.ts"),
  );
  if (config.__tag === "Err")
    throw Error(JSON.stringify(config));
  const site = mkdtempSync(
    join(tmpdir(), "edge-pricing-"),
  );
  const origin = "https://example.test";
  const docs = join(root, "site");
  try {
    const built = await build({
      configDir: root,
      contentDir: docs,
      outDir: site,
      assetsDir: join(root, "public"),
      base: "/",
      config: config.content,
    });
    if (built.__tag === "Err")
      throw Error(JSON.stringify(built.content));
    const result = edgeBundle(
      [{ docs, mount: "" }],
      site,
      origin,
      1,
    );
    if (
      result.__tag === "Err" ||
      Array.isArray(result.content)
    )
      throw Error(JSON.stringify(result));
    const bundle = result.content;
    const worker = docsWorker({
      origin,
      name: "pricing",
      rows: bundle,
    });
    const call = async (
      name: string,
      args: unknown,
    ) => {
      const res = await worker.fetch(
        new Request(origin + "/mcp", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "mcp-protocol-version": "2025-11-25",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "tools/call",
            params: { name, arguments: args },
          }),
        }),
        {
          ASSETS: {
            fetch: async () => new Response(""),
          },
        },
      );
      const frame: unknown = await res.json();
      if (object(frame) && object(frame.error))
        return frame.error;
      if (!object(frame) || !object(frame.result))
        throw Error(JSON.stringify(frame));
      return frame.result;
    };
    const invoke = async (
      name: string,
      args: unknown,
    ) => {
      const reply = await call(name, args);
      if (!object(reply.structuredContent))
        throw Error(JSON.stringify(reply));
      return reply.structuredContent;
    };
    const collection = "ai-pricing";
    const catalog = await invoke(
      "list_collections",
      {},
    );
    const list = await invoke("list_records", {
      collection,
      offset: 1,
      limit: 1,
    });
    const found = await invoke("search_content", {
      query: "team",
      collection,
    });
    const docsOnly = await invoke(
      "search_content",
      { query: "team", collection: "docs" },
    );
    const article = await invoke("get_article", {
      collection,
      path: "orbit-team",
    });
    const invalid = await call("list_records", {
      collection,
      offset: -1,
    });
    return all([
      check(
        edgeBundle([], site, origin, 0).__tag,
        toBe("Ok"),
      ),
      check(
        edgeBundle([], site, origin, 1).__tag,
        toBe("Err"),
      ),
      check(
        publicBundleOf({
          ...bundle,
          collections: [
            ...bundle.collections,
            ...bundle.collections,
          ],
        }).__tag,
        toBe("Err"),
      ),
      check(
        publicBundleOf({
          ...bundle,
          rows: [...bundle.rows, {}],
        }).__tag,
        toBe("Err"),
      ),
      check(
        Array.isArray(catalog.collections) &&
          object(catalog.collections[1]) &&
          object(catalog.collections[1].schema) &&
          catalog.collections[1].schema
            .additionalProperties === false,
        toBe(true),
      ),
      check(list.total, toBe(4)),
      check(
        Array.isArray(list.items) &&
          list.items.length === 1 &&
          object(list.items[0]) &&
          list.items[0].id === "orbit-team" &&
          !("data" in list.items[0]),
        toBe(true),
      ),
      check(
        Array.isArray(found.results) &&
          found.results.length === 1 &&
          object(found.results[0]) &&
          found.results[0].path === "/orbit-team",
        toBe(true),
      ),
      check(docsOnly.results, toEqual([])),
      check(
        object(article.data) &&
          article.data.monthlyPriceMinor === 2499,
        toBe(true),
      ),
      check(invalid.code, toBe(-32602)),
    ]);
  } finally {
    rmSync(site, {
      recursive: true,
      force: true,
    });
  }
});

test("a collection under one language edition reaches the edge bundle", async () => {
  const root = join(
    process.cwd(),
    "../plggpress/fixtures/pricing",
  );
  const config = await loadConfig(
    join(root, "site.config.ts"),
  );
  if (config.__tag === "Err")
    throw Error(JSON.stringify(config));
  const site = mkdtempSync(
    join(tmpdir(), "edge-edition-"),
  );
  const origin = "https://example.test";
  const docs = join(root, "site");
  try {
    const built = await build({
      configDir: root,
      contentDir: docs,
      outDir: join(site, "ja"),
      assetsDir: join(root, "public"),
      base: "/ja/",
      config: config.content,
    });
    if (built.__tag === "Err")
      throw Error(JSON.stringify(built.content));
    const result = edgeBundle(
      [{ docs, mount: "ja" }],
      site,
      origin,
      1,
    );
    if (
      result.__tag === "Err" ||
      Array.isArray(result.content)
    )
      throw Error(JSON.stringify(result));
    const record = result.content.rows.find(
      (row) =>
        object(row) &&
        row.collection === "ai-pricing" &&
        row.id === "orbit-team",
    );
    return all([
      check(
        result.content.collections[0]?.jsonUrl,
        toBe(
          origin + "/ja/api/data/ai-pricing.json",
        ),
      ),
      check(
        object(record) ? record.url : "",
        toBe(
          origin +
            "/ja/data/ai-pricing/orbit-team/",
        ),
      ),
    ]);
  } finally {
    rmSync(site, {
      recursive: true,
      force: true,
    });
  }
});
