#!/usr/bin/env node
// plgg-flow MCP server over stdio: the draw_flow tool and its MCP Apps view.
import { runStdioServer } from "plgg-mcp/node";
import {
  flowMcpTools,
  flowMcpResources,
} from "../dist/mcp.es.js";
import manifest from "../package.json" with { type: "json" };
const { version } = manifest;
runStdioServer(
  flowMcpTools,
  { name: "plgg-flow", version },
  flowMcpResources,
);
