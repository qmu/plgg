// The Worker answers MCP and applies the pane asset policy.
import { joinedTo } from "../../../sites";
import { docsWorker } from "plgg-cms/edge";
import rows from "./mcp-rows.json";

const origin = "https://plggpress.qmu.co.jp";

export default docsWorker({
  name: "plggpress",
  origin,
  embedders: joinedTo(origin).embedders,
  rows,
});
