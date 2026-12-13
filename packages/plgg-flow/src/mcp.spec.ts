import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { isErr } from "plgg";
import { asJsonObject } from "plgg-mcp";
import {
  drawFlowTool,
  diagramViewResource,
  DIAGRAM_VIEW,
} from "plgg-flow/mcp";

const draw = async (spec: string) => {
  const result = await drawFlowTool.call({
    spec,
  });
  if (isErr(result))
    return { output: {}, svg: "", isError: true };
  const decoded = asJsonObject(
    result.content.structuredContent,
  );
  const output = isErr(decoded)
    ? {}
    : decoded.content;
  return {
    output,
    svg:
      typeof output.svg === "string"
        ? output.svg
        : "",
    isError: result.content.isError,
  };
};

test("draw_flow returns an SVG for a spec and names its view", async () => {
  const result = await draw("A -> B\nB -> C");
  return all([
    check(result.isError, toBe(false)),
    check(result.output.nodes, toBe(3)),
    check(result.output.edges, toBe(2)),
    check(
      result.svg.startsWith("<svg xmlns"),
      toBe(true),
    ),
    check(
      drawFlowTool.meta.ui.resourceUri,
      toBe(DIAGRAM_VIEW),
    ),
  ]);
});

test("draw_flow answers a missing spec with a tool error", async () => {
  const r = await drawFlowTool.call({});
  return check(
    r.__tag === "Ok" && r.content.isError,
    toBe(true),
  );
});

test("the diagram view is an MCP Apps page", async () => {
  const r = await diagramViewResource.read();
  return all([
    check(
      diagramViewResource.mimeType,
      toBe("text/html;profile=mcp-app"),
    ),
    check(
      r.__tag === "Ok" &&
        r.content.includes("ui/initialize"),
      toBe(true),
    ),
  ]);
});

test("draw_flow lays the boxes out so they do not stack", async () => {
  const { svg } = await draw(
    "A -> B\nB -> C\nB -> D",
  );
  const xs = new Set(
    Array.from(
      svg.matchAll(
        /transform="translate\(([-\d.]+) [-\d.]+\) scale/g,
      ),
      (m) => m[1],
    ),
  );
  return check(xs.size > 1, toBe(true));
});

test("the drawn SVG carries no ground, grid or board colour", async () => {
  const { svg } = await draw("A -> B");
  return all([
    check(
      svg.includes("ground-surface"),
      toBe(false),
    ),
    check(
      svg.includes("world-grid"),
      toBe(false),
    ),
    check(
      svg.includes("background-color"),
      toBe(false),
    ),
    check(
      svg.includes('data-node="A"'),
      toBe(true),
    ),
  ]);
});
