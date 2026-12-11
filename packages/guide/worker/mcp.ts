/**
 * The **production** Worker entry: it runs for `/mcp`
 * alone (`assets.run_worker_first` names only that path),
 * so every page is still served straight from `dist/` by
 * the asset layer.
 *
 * `/mcp` is the guide's public MCP server — anonymous and
 * read-only — answered here, in the Worker itself, from
 * the rows the build wrote (`mcp-rows.json`, by
 * `plgg-cms mcp-rows`). Nothing runs anywhere else.
 */
import { docsWorker } from "plgg-cms/edge";
import rows from "./mcp-rows.json";

export default docsWorker({
  name: "plgg",
  origin: "https://plgg.qmu.co.jp",
  rows,
});
