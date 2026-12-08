/**
 * The shape the typecheck gate sees for `mcp-rows.json`,
 * which `npm run build` writes (`plgg-cms mcp-rows`) and
 * git ignores: a clean checkout has no such file, so the
 * Worker's import is declared here instead. The rows are
 * `unknown` on purpose — `mcp.ts` narrows each one with
 * its own guard before use.
 */
declare const rows: unknown;
export default rows;
