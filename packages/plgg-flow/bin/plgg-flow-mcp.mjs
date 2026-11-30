#!/usr/bin/env node
// plgg-flow MCP server over stdio: the draw_flow tool and its MCP Apps view.
import { runStdioServer } from "plgg-mcp";
import { flowMcpTools, flowMcpResources } from "../dist/mcp.es.js";
import { readFileSync } from "node:fs";
const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
runStdioServer(flowMcpTools, { name: "plgg-flow", version }, flowMcpResources);
