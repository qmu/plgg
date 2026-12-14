// The Worker answers MCP and applies the pane asset policy.
import { joinedTo } from "../../../sites";
import { docsWorker } from "plgg-cms/edge";
import rows from "./mcp-rows.json";
import { mcpServer } from "../mcpServer";

const origin = "https://plgg.qmu.co.jp";

export default docsWorker({
  name: mcpServer.name,
  title: mcpServer.title,
  origin,
  embedders: joinedTo(origin).embedders,
  rows,
});
