import {
  type InvalidError,
  type Result,
  asSoftStr,
  cast,
  forProp,
  isErr,
  ok,
} from "plgg";
import {
  type Tool,
  type ToolRegistry,
  type ResourceRegistry,
  asJsonObject,
  errorResult,
  uiAppResource,
  uiToolMeta,
} from "plgg-mcp";
import {
  parseSpec,
  specFlow,
} from "plgg-flow/dsl";
import { svgImage } from "plgg-flow/imageExport";

/**
 * The diagram alone: the editor's ground plane, grid, depth stems and
 * board colour are drawing aids, not part of the picture.
 */
export const plainSvg = (svg: string): string =>
  svg
    .replace(
      /<polygon class="ground-surface"[^>]*><\/polygon>/g,
      "",
    )
    .replace(
      /<path class="(?:world-grid|depth-stems)"[^>]*><\/path>/g,
      "",
    )
    .replace(
      / style="background-color:[^";]*;?/,
      ' style="',
    );

/** The MCP Apps view that shows a drawn diagram. */
export const DIAGRAM_VIEW =
  "ui://plgg-flow/diagram";

const specOf = (
  args: unknown,
): Result<
  { readonly spec: string },
  InvalidError
> =>
  cast(
    args,
    asJsonObject,
    forProp("spec", asSoftStr),
  );

/**
 * `draw_flow` returns an SVG in `structuredContent` and a short
 * text summary. Invalid DSL produces a tool error naming the line.
 */
export const drawFlowTool = {
  name: "draw_flow",
  description:
    'Draw a diagram from plgg-flow DSL text. One statement per line, e.g. "A -> B", "B -> C", "node B label \\"Bee\\"". Laid out left to right unless the spec has a "layout" line. Returns the SVG and shows it in an MCP Apps view.',
  inputSchema: {
    type: "object",
    properties: {
      spec: {
        type: "string",
        minLength: 1,
        maxLength: 65536,
        description: "plgg-flow DSL text",
      },
    },
    required: ["spec"],
    additionalProperties: false,
  },
  meta: uiToolMeta(DIAGRAM_VIEW),
  call: async (args) => {
    const input = specOf(args);
    if (
      isErr(input) ||
      input.content.spec.trim() === ""
    )
      return ok(
        errorResult(
          "draw_flow requires a 'spec' string",
        ),
      );
    const source = input.content.spec;
    // A spec with no layout of its own is laid out left to right,
    // so its boxes never stack on one spot.
    const parsed = parseSpec(
      /^\s*layout\b/m.test(source)
        ? source
        : "layout layered right\n" + source,
    );
    if (parsed.__tag === "Err")
      return ok(errorResult(parsed.content));
    const flow = specFlow(parsed.content);
    const svg = plainSvg(svgImage(flow));
    return ok({
      content: [
        {
          type: "text",
          text: `Drew ${flow.nodes.length} nodes and ${flow.edges.length} edges.`,
        },
      ],
      isError: false,
      structuredContent: {
        svg,
        nodes: flow.nodes.length,
        edges: flow.edges.length,
      },
    });
  },
} satisfies Tool;

/** The view's HTML: waits for the host's tool result and shows the SVG. */
export const diagramViewHtml = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:transparent}#d{padding:8px}#d svg{display:block;max-width:100%}</style>
</head><body><div id="d">…</div><script>
(()=>{let n=1;const send=m=>parent.postMessage(Object.assign({jsonrpc:"2.0"},m),"*");
const size=()=>send({method:"ui/notifications/size-changed",params:{width:document.body.scrollWidth,height:document.body.scrollHeight}});
const show=r=>{const s=r&&r.structuredContent&&r.structuredContent.svg;if(typeof s!=="string")return;
const doc=new DOMParser().parseFromString(s,"image/svg+xml");const svg=doc.documentElement;
if(svg.nodeName!=="svg")return;svg.querySelectorAll("script,foreignObject").forEach(e=>e.remove());
const d=document.getElementById("d");const el=document.importNode(svg,true);d.replaceChildren(el);
try{const b=el.getBBox();const p=16;el.setAttribute("viewBox",[b.x-p,b.y-p,b.width+2*p,b.height+2*p].join(" "));}catch(_){}
el.removeAttribute("width");el.removeAttribute("height");el.style.width="100%";el.style.height="auto";el.style.maxHeight="70vh";size();};
addEventListener("message",e=>{const m=e.data||{};if(m.method==="ui/notifications/tool-result")show(m.params);});
const id=n++;send({id,method:"ui/initialize",params:{protocolVersion:"2026-01-26",appInfo:{name:"plgg-flow diagram",version:"1"},appCapabilities:{}}});
addEventListener("message",function f(e){const m=e.data||{};if(m.id===id){removeEventListener("message",f);send({method:"ui/notifications/initialized",params:{}});}});
})();
</script></body></html>`;

export const diagramViewResource = uiAppResource({
  uri: DIAGRAM_VIEW,
  name: "plgg-flow diagram",
  description:
    "Shows a diagram drawn by draw_flow",
  read: async () => ok(diagramViewHtml),
});

export const flowMcpTools: ToolRegistry = [
  drawFlowTool,
];
export const flowMcpResources: ResourceRegistry =
  [diagramViewResource];
