/**
 * The site's Worker: `/mcp` is its public, anonymous,
 * read-only MCP server over the rows the build wrote
 * (`mcp-rows.json`, by `plgg-cms mcp-rows`); every other
 * path is the static site (`assets.run_worker_first`
 * names `/mcp` alone).
 */
import { docsWorker } from "plgg-cms/edge";
import rows from "./mcp-rows.json";

export default docsWorker({
  name: "plggstrap",
  origin: "https://plggstrap.qmu.co.jp",
  rows,
});
