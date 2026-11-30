import { test, check, toBe } from "plgg-test";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { isErr } from "plgg";
import { publicServer } from "plgg-cms/public/server";
const request = async (
  server: (r: Request) => Promise<Response>,
  url: string,
  method: string,
  frame: unknown,
  headers: Record<string, string> = {},
) => {
  const res = await server(
    new Request("http://localhost" + url, {
      method,
      headers: {
        ...headers,
        "content-type": "application/json",
        "mcp-protocol-version": "2025-11-25",
      },
      ...(method === "POST"
        ? { body: JSON.stringify(frame) }
        : {}),
    }),
  );
  return {
    status: res.status,
    text: await res.text(),
    retry: res.headers.get("retry-after"),
  };
};
test("public release excludes draft articles and exposes only its three tools", async () => {
  const dir = mkdtempSync(
    join(tmpdir(), "public-mcp-"),
  );
  try {
    for (const path of [
      "visible",
      "draft",
      "private",
    ]) {
      mkdirSync(join(dir, "site", path), {
        recursive: true,
      });
      mkdirSync(join(dir, "docs"), {
        recursive: true,
      });
      writeFileSync(
        join(dir, "docs", path + ".md"),
        path === "visible"
          ? "# Page\ntext<!-- editorialnote -->"
          : path === "private"
            ? "---\npublic: false\n---\n"
            : "---\ndraft: true\n---\n",
      );
      writeFileSync(
        join(dir, "site", path, "index.html"),
        '<div class="vp-doc"><h1>' +
          path +
          "</h1><p>text</p><!-- editorialnote --></div>",
      );
    }
    const index = join(dir, "index.sqlite");
    execFileSync(process.execPath, [
      "bin/plgg-cms.mjs",
      "mcp-index",
      join(dir, "docs"),
      join(dir, "site"),
      index,
      "https://qmu.co.jp",
      "1",
    ]);
    const start = publicServer(index, 1, [
      "https://qmu.co.jp",
    ]);
    if (isErr(start))
      return check(start.content, toBe(""));
    const rpc = (
      method: string,
      params: unknown,
    ) =>
      request(
        start.content.server,
        "/mcp",
        "POST",
        {
          jsonrpc: "2.0",
          id: 1,
          method,
          params,
        },
      );
    const call = (name: string, args: unknown) =>
      rpc("tools/call", {
        name,
        arguments: args,
      });
    const frame = {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
    };
    const guard = (origin: string) =>
      request(
        start.content.server,
        "/mcp",
        "POST",
        frame,
        { origin },
      );
    const refused = await Promise.all(
      ["null", "https://denied.example"].map(
        guard,
      ),
    );
    const get = await request(
      start.content.server,
      "/mcp",
      "GET",
      {},
    );
    const oversized = await request(
      start.content.server,
      "/mcp",
      "POST",
      "a".repeat(16384),
    );
    const burst = await Promise.all(
      Array.from({ length: 17 }, () =>
        request(
          start.content.server,
          "/mcp",
          "POST",
          frame,
        ),
      ),
    );
    const allowed = await guard(
      "https://qmu.co.jp",
    );
    const cached = await Promise.all(
      [100, 101].map((id) =>
        request(
          start.content.server,
          "/mcp",
          "POST",
          {
            jsonrpc: "2.0",
            id,
            method: "tools/call",
            params: {
              name: "get_article",
              arguments: {
                collection: "docs",
                path: "/visible",
              },
            },
          },
        ),
      ),
    );
    const cacheFrames = cached.map((r) =>
      JSON.parse(r.text),
    );
    const list = await rpc("tools/list", {});
    const names = JSON.parse(list.text)
      .result.tools.map(
        (tool: { name: string }) => tool.name,
      )
      .sort()
      .join(",");
    const statuses = await Promise.all(
      [
        "/",
        "/api",
        "/edit",
        "/requests",
        "/media",
        "/admin",
        "/api/agent",
        "/.well-known/openid-configuration",
      ].map(
        async (path) =>
          (
            await request(
              start.content.server,
              path,
              "GET",
              {},
            )
          ).status,
      ),
    );
    const absent = await Promise.all(
      ["draft", "private", "editorialnote"].map(
        async (query) => {
          const search = await call(
            "search_content",
            { query },
          );
          const get = await call("get_article", {
            collection: "docs",
            path: "/" + query,
          });
          return (
            JSON.parse(search.text).result
              .structuredContent.results
              .length === 0 && get.status === 400
          );
        },
      ),
    );
    const unknown = await call(
      "write_article",
      {},
    );
    const visible = await call("get_article", {
      collection: "docs",
      path: "/visible",
    });
    const badSearch = await Promise.all(
      [
        { query: "x", limit: 0 },
        { query: "x", limit: 1.5 },
        { query: "x", limit: 51 },
        { query: "x".repeat(257) },
      ].map((args) =>
        call("search_content", args),
      ),
    );
    const badPath = await call("get_article", {
      collection: "docs",
      path: "x".repeat(1025),
    });
    const wrong = publicServer(index, 2, []);
    if (isErr(wrong))
      return check(wrong.content, toBe(""));
    const health = await request(
      wrong.content.server,
      "/health",
      "GET",
      {},
    );
    wrong.content.close();
    start.content.close();
    return check(
      allowed.status === 200 &&
        cacheFrames[0].id === 100 &&
        cacheFrames[1].id === 101 &&
        JSON.stringify(cacheFrames[0].result) ===
          JSON.stringify(cacheFrames[1].result) &&
        refused.every((r) => r.status === 403) &&
        get.status === 405 &&
        oversized.status === 413 &&
        burst.some(
          (r) =>
            r.status === 429 && r.retry === "1",
        ) &&
        names ===
          "get_article,list_collections,search_content" &&
        statuses.every((s) => s === 404) &&
        absent.every(Boolean) &&
        health.status === 503 &&
        badSearch.every(
          (r) => r.status === 400,
        ) &&
        badPath.status === 400 &&
        unknown.status === 400 &&
        visible.status === 200 &&
        !visible.text.includes("editorialnote"),
      toBe(true),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
