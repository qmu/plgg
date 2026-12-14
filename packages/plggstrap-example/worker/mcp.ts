// The Worker answers MCP and applies the pane asset policy.
import { joinedTo } from "../../../sites";
import { docsWorker } from "plgg-cms/edge";
import skills from "./mcp-skills.json";
import rows from "./mcp-rows.json";
import { mcpServer } from "../site/mcpServer";

const origin = "https://plggstrap.qmu.co.jp";

export default docsWorker({
  name: mcpServer.name,
  title: mcpServer.title,
  origin,
  embedders: joinedTo(origin).embedders,
  rows,
  skills,
});
