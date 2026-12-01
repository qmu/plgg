import { test, check, all, toBe } from "plgg-test";
import { drawFlowTool, diagramViewResource, DIAGRAM_VIEW } from "plgg-flow/mcp";

test("draw_flow returns an SVG for a spec and names its view", async () => {
  const r = await drawFlowTool.call({ spec: "A -> B\nB -> C" });
  const res = r.__tag === "Ok" ? r.content : undefined;
  const sc = res?.structuredContent as { svg: string; nodes: number; edges: number } | undefined;
  return all([
    check(res?.isError, toBe(false)),
    check(sc?.nodes, toBe(3)),
    check(sc?.edges, toBe(2)),
    check(sc?.svg.startsWith("<svg xmlns"), toBe(true)),
    check((drawFlowTool.meta as { ui: { resourceUri: string } }).ui.resourceUri, toBe(DIAGRAM_VIEW)),
  ]);
});

test("draw_flow answers a missing spec with a tool error", async () => {
  const r = await drawFlowTool.call({});
  return check(r.__tag === "Ok" && r.content.isError, toBe(true));
});

test("the diagram view is an MCP Apps page", async () => {
  const r = await diagramViewResource.read();
  return all([
    check(diagramViewResource.mimeType, toBe("text/html;profile=mcp-app")),
    check(r.__tag === "Ok" && r.content.includes("ui/initialize"), toBe(true)),
  ]);
});

test("draw_flow lays the boxes out so they do not stack", async () => {
  const r = await drawFlowTool.call({ spec: "A -> B\nB -> C\nB -> D" });
  const svg = r.__tag === "Ok" ? String((r.content.structuredContent as { svg: string }).svg) : "";
  const xs = new Set(Array.from(svg.matchAll(/transform="translate\(([-\d.]+) [-\d.]+\) scale/g), (m) => m[1]));
  return check(xs.size > 1, toBe(true));
});

test("the drawn SVG carries no ground, grid or board colour", async () => {
  const r = await drawFlowTool.call({ spec: "A -> B" });
  const svg = r.__tag === "Ok" ? String((r.content.structuredContent as { svg: string }).svg) : "";
  return all([
    check(svg.includes("ground-surface"), toBe(false)),
    check(svg.includes("world-grid"), toBe(false)),
    check(svg.includes("background-color"), toBe(false)),
    check(svg.includes('data-node="A"'), toBe(true)),
  ]);
});
