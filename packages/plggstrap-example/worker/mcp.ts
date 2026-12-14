// The Worker answers MCP and applies the pane asset policy.
import { joinedTo } from "../../../sites";
import { docsWorker } from "plgg-cms/edge";
import rows from "./mcp-rows.json";

const origin = "https://plggstrap.qmu.co.jp";

export default docsWorker({
  name: "plggstrap",
  title: "plggstrap Docs MCP",
  origin,
  embedders: joinedTo(origin).embedders,
  rows,
});
