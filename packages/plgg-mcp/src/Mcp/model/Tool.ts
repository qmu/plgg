import {
  type SoftStr,
  type PromisedResult,
  type Defect,
} from "plgg";
import { type JsonObject } from "plgg-mcp/domain/model/Json";

/**
 * An MCP tool result — a list of content blocks (only `text`
 * here) plus an `isError` flag the client surfaces. A tool
 * NEVER throws; a domain failure returns `isError: true` with a
 * message block.
 */
export type ToolResult = Readonly<{
  content: ReadonlyArray<
    Readonly<{ type: "text"; text: SoftStr }>
  >;
  isError: boolean;
  /** Optional structured result (MCP `structuredContent`). */
  structuredContent?: unknown;
}>;

/**
 * One registered MCP tool. `inputSchema` is the JSON-Schema the
 * client validates against and `tools/list` echoes; `call`
 * takes the raw `arguments` and decodes them against that
 * schema ITSELF (fail-closed) — the dispatcher never trusts the
 * shape. `Result`, never a throw.
 */
export type Tool = Readonly<{
  name: SoftStr;
  description: SoftStr;
  inputSchema: unknown;
  /**
   * Optional tool metadata, listed as `_meta` — e.g. an MCP
   * Apps view: `{ ui: { resourceUri: "ui://…" } }`.
   */
  meta?: unknown;
  outputSchema?: unknown;
  annotations?: unknown;
  call: (
    args: unknown,
  ) => PromisedResult<ToolResult, Defect>;
}>;

/** The set of tools a server exposes. */
export type ToolRegistry = ReadonlyArray<Tool>;

/**
 * A resource the server offers (`resources/list`,
 * `resources/read`): its address, name and media type, and how
 * to read its text — e.g. an MCP Apps view at `ui://…` with
 * `text/html;profile=mcp-app`.
 */
export type Resource = Readonly<{
  uri: SoftStr;
  name: SoftStr;
  mimeType: SoftStr;
  description?: SoftStr;
  _meta?: JsonObject;
  read: () => PromisedResult<SoftStr, Defect>;
}>;

export type ResourceRegistry =
  ReadonlyArray<Resource>;

/**
 * Identity + version a server reports at `initialize`.
 * `name` is the programmatic id; `title` (MCP
 * 2025-06-18 `Implementation.title`) is the optional
 * human display name, emitted only when set.
 */
export type ServerInfo = Readonly<{
  name: SoftStr;
  version: SoftStr;
  title?: SoftStr;
}>;

/** A plain-text tool result (the common case). */
export const textResult = (
  text: SoftStr,
): ToolResult => ({
  content: [{ type: "text", text }],
  isError: false,
});

/** An error tool result — a message the client shows as a failure. */
export const errorResult = (
  message: SoftStr,
): ToolResult => ({
  content: [{ type: "text", text: message }],
  isError: true,
});
