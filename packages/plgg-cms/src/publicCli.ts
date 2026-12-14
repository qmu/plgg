import { bundleSkills } from "plgg-cms/content/Ingest/usecase/skillBundle";
import { edgeBundle } from "plgg-cms/content/Ingest/usecase/edgeBundle";
import { releasePublicIndex } from "plgg-cms/content/Ingest/usecase/releasePublicIndex";
import { serve } from "plgg-server/node";
import { isErr } from "plgg";
import { writeFileSync } from "node:fs";
import { buildPublicIndex } from "plgg-cms/content/Ingest/usecase/buildPublicIndex";
import { publicServer } from "plgg-cms/public/server";
const fail = (message: string) => {
  console.error(message);
  process.exitCode = 1;
};
const run = async () => {
  const [
    command = "",
    first = "",
    second = "",
    third = "",
    base = "",
    count = "",
  ] = process.argv.slice(2);
  if (command === "mcp-release") {
    const [
      mode = "",
      current = "",
      docs = "",
      site = "",
      url = "",
      expected = "",
    ] = process.argv.slice(3);
    if (mode !== "build" && mode !== "rollback")
      return fail("Expected build or rollback");
    const result = await releasePublicIndex(
      current,
      mode === "build"
        ? {
            mode,
            docs,
            site,
            base: url,
            expected: Number(expected),
          }
        : { mode, expected: Number(docs) },
    );
    return isErr(result)
      ? fail(result.content)
      : console.log(
          JSON.stringify({
            count: result.content,
          }),
        );
  }
  if (command === "mcp-skills") {
    const result = bundleSkills(second, third);
    if (isErr(result))
      return fail(result.content);
    writeFileSync(
      first,
      JSON.stringify(result.content),
    );
    return console.log(
      JSON.stringify({
        count: result.content.length,
      }),
    );
  }
  if (command === "mcp-rows") {
    // the edge index: rows for a site's Worker to
    // bundle. The corpus argument is a comma list of
    // `dir` or `mount=dir` (e.g. `site/ja,en=site/en`).
    const corpora = second
      .split(",")
      .filter(Boolean)
      .map((entry) => {
        const at = entry.indexOf("=");
        return at < 0
          ? { docs: entry, mount: "" }
          : {
              docs: entry.slice(at + 1),
              mount: entry.slice(0, at),
            };
      });
    const result = edgeBundle(
      corpora,
      third,
      base,
      Number(count),
    );
    if (isErr(result))
      return fail(result.content);
    writeFileSync(
      first,
      JSON.stringify(result.content),
    );
    return console.log(
      JSON.stringify({
        count: Array.isArray(result.content)
          ? result.content.length
          : result.content.rows.filter(
              (r) => r.collection === "docs",
            ).length,
      }),
    );
  }
  if (command === "mcp-index") {
    const result = await buildPublicIndex(
      first,
      second,
      third,
      base,
      Number(count),
    );
    return isErr(result)
      ? fail(result.content)
      : console.log(
          JSON.stringify({
            count: result.content,
          }),
        );
  }
  const result = publicServer(
    first,
    Number(
      command === "mcp-check"
        ? second
        : process.env.MCP_EXPECTED_COUNT,
    ),
    (process.env.MCP_ORIGINS ?? "")
      .split(",")
      .filter(Boolean),
  );
  if (isErr(result)) return fail(result.content);
  if (command === "mcp-check") {
    result.content.close();
    if (!result.content.ready)
      fail("Index validation failed");
    return;
  }
  serve({
    port: Number(process.env.PORT ?? 8080),
    hostname: process.env.HOST ?? "127.0.0.1",
    maxBodyBytes: 16384,
  })(result.content.server)
    .once("close", result.content.close)
    .once("error", (e) => fail(e.message));
};
run().catch(() =>
  fail("Cannot start public MCP"),
);
