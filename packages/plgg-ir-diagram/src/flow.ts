import {
  btnLinkClass,
  statusClass,
} from "plggstrap/hooks";
import { sheetCss } from "plgg-ir-diagram/sheetCss";
import { ok, type Result } from "plgg";
import {
  fitFlow,
  fitWidth,
  reflow,
  frameOf,
  flowView,
  nodeSize,
  viewAt,
  type Flow,
  type FlowNode,
} from "plgg-flow";
import {
  arrangeSpec,
  placementKey,
  arrangeable,
} from "plgg-ir-diagram/arranged";
import {
  parseSpec,
  specFlow,
} from "plgg-flow/dsl";
import {
  el,
  attr,
  text,
  raw,
  renderToString,
  type Html,
} from "plgg-view";

/** The frame's fixed width; text is set for scale 1 on it. */
const frameWidth = 736;
/** A sheet placed by its relations is set for the page's
 * text column, so it is read at full size there. */
const columnWidth = 576;

/**
 * A frame as tall as the diagram it holds: the nodes' height
 * at scale 1 plus a margin, never under 240. A short diagram
 * gets a short figure instead of one padded out to a fixed
 * ratio; the width stays put so the text keeps its size.
 */
const snug = (
  flow: Flow,
  width = frameWidth,
): Flow => {
  const yBounds = [
    ...flow.nodes.flatMap((n: FlowNode) => [
      n.position.y - nodeSize(n).height / 2,
      n.position.y + nodeSize(n).height / 2,
    ]),
    // a wire bent around the nodes is drawn too
    ...flow.edges.flatMap((e) =>
      [
        ...(e.via ?? []),
        ...(e.waypoints ?? []),
      ].map((p) => p.y),
    ),
  ];
  const span =
    yBounds.length === 0
      ? 0
      : Math.max(...yBounds) -
        Math.min(...yBounds);
  // a narrow diagram gets a narrow frame too, so a
  // small screen fits the drawing, not empty margins
  const xBounds = flow.nodes.flatMap(
    (n: FlowNode) => [
      n.position.x - nodeSize(n).width / 2,
      n.position.x + nodeSize(n).width / 2,
    ],
  );
  const across =
    xBounds.length === 0
      ? width
      : Math.max(...xBounds) -
        Math.min(...xBounds);
  return {
    ...flow,
    frame: {
      x: Math.min(
        width,
        Math.max(240, Math.ceil(across + 96)),
      ),
      y: Math.max(240, Math.ceil(span + 120)),
    },
  };
};

/** The flow a fenced `plgg-flow` block draws, fitted to its frame. */
export const sourceFlow = (
  source: string,
  given?: number,
): Result<Flow, string> => {
  const parsed = parseSpec(source);
  const width =
    given ??
    (parsed.__tag === "Ok" &&
    arrangeable(parsed.content)
      ? columnWidth
      : frameWidth);
  if (parsed.__tag === "Err") return parsed;
  const placed = specFlow(
    arrangeSpec(parsed.content, width),
  );
  // a sheet too wide to read there is placed again
  const read = reflow(width)(placed);
  return ok(
    read === placed
      ? fitFlow(snug(placed, width))
      : fitWidth(width)(read),
  );
};

/** The column width under which a sheet is read narrow. */
export const narrowWidth = 360;
const narrowBelow = 560;

/**
 * The still figure, drawn for the wide column and, when the
 * arrangement differs, for a narrow one; the page shows the
 * one that fits its column.
 */
const stillFigures = (
  source: string,
  wide: Flow,
): readonly Html<never>[] => {
  const parsed = parseSpec(source);
  const narrow = sourceFlow(source, narrowWidth);
  if (
    parsed.__tag === "Err" ||
    narrow.__tag === "Err" ||
    // rooms and charts keep one geometry at every width
    !!wide.rooms ||
    !!wide.chart ||
    (frameOf(wide).x ===
      frameOf(narrow.content).x &&
      placementKey(wide) ===
        placementKey(narrow.content))
  )
    return [
      el(
        "figure",
        [attr("class", "plgg-flow")],
        [board(wide)],
      ),
    ];
  return [
    el(
      "figure",
      [
        attr("class", "plgg-flow"),
        attr("data-fit", "wide"),
      ],
      [board(wide)],
    ),
    el(
      "figure",
      [
        attr("class", "plgg-flow"),
        attr("data-fit", "narrow"),
      ],
      [board(narrow.content)],
    ),
  ];
};

/** Only the escaped plgg-view SSR result enters raw(). */
const board = (flow: Flow) =>
  raw(renderToString(flowView(flow)));

/**
 * The static form of a `plgg-flow` block: a drawn board that
 * reads without script, the source under it. The browser
 * runtime replaces it with the interactive board.
 */
export const flowWidget = (
  source: string,
  info = "",
): Html<never> => {
  const r = sourceFlow(source);
  const listing = el<never>(
    "details",
    [],
    [
      el("summary", [], [text("ソース")]),
      el(
        "pre",
        [],
        [el("code", [], [text(source)])],
      ),
    ],
  );
  return r.__tag === "Err"
    ? el(
        "figure",
        [attr("class", "plgg-flow-error")],
        [
          el(
            "p",
            [
              attr("class", statusClass),
              attr("data-error", ""),
            ],
            [text(r.content)],
          ),
          listing,
        ],
      )
    : info.split(/\s+/).includes("fill")
      ? el(
          "div",
          [attr("class", "flow-sheet")],
          [
            el(
              "div",
              [attr("class", "stage")],
              [
                el(
                  "div",
                  [attr("class", "canvas-wrap")],
                  [board(r.content)],
                ),
                ...(info
                  .split(/\s+/)
                  .includes("dsl")
                  ? [
                      el(
                        "aside",
                        [attr("class", "dsl")],
                        [listing],
                      ),
                    ]
                  : []),
              ],
            ),
          ],
        )
      : el(
          "div",
          [attr("class", "plgg-flow-still")],
          stillFigures(source, r.content),
        );
};

/** The 3D angle the "立体" control turns to. */
export const tilted = (flow: Flow) =>
  fitFlow(viewAt(-0.48, 0.42)(flow));

const root = '[data-island="plgg-flow"]';
export const flowCss = `
${root}{--ink:var(--pm-text);--rule:var(--pm-primary-border,var(--pm-text));--paper:var(--pm-surface);--graphite:var(--pm-muted);--trace:var(--pm-border);--wash:var(--pm-surface-2);--pencil:color-mix(in srgb,var(--paper) 66%,var(--ink));--display:system-ui,sans-serif;--body:system-ui,sans-serif;
color:var(--ink);background:var(--paper);}
${root}{container-type:inline-size}
@container (max-width:${narrowBelow - 1}px){${root} figure[data-fit=wide]{display:none}}
@container (min-width:${narrowBelow}px){${root} figure[data-fit=narrow]{display:none}}
${root} figure{margin:0;position:relative;max-width:100%;overflow:hidden}
${root} figure .flow-board{display:block;width:100%;max-width:100%;height:auto}
${root} .controls{position:absolute;top:8px;left:8px;display:flex}
${root} .controls button{font:inherit;font-size:12px;cursor:pointer;background:var(--paper);color:var(--ink);border:1px solid var(--ink);padding:3px 10px}
${root} .controls button+button{margin-left:-1px}
${root} .controls button:hover{background:var(--trace)}
${root} summary{cursor:pointer;padding:6px 0;font-size:12px;color:var(--graphite)}
${root} pre,${root} figure textarea{width:100%;margin:0;font:12.5px/1.65 ui-monospace,Menlo,monospace;padding:10px;border:1px solid var(--ink);background:var(--paper);color:var(--ink)}
${root} figure .maximise{position:absolute;right:8px;bottom:8px;width:32px;height:32px;display:grid;place-items:center;font:16px/1 system-ui,sans-serif;cursor:pointer;background:none;color:var(--ink);border:0;padding:0;z-index:2}
${root} figure .maximise:hover{opacity:.7}
${root} figure.max{position:fixed;inset:0;z-index:200;display:grid;grid-template-columns:minmax(0,1fr) minmax(320px,32%);background:var(--paper);overflow:hidden}
${root} figure.max .flow-board{min-width:0;height:100%;grid-column:1}
${root} figure.max .maximise{right:calc(max(320px,32%) + 12px);bottom:12px}
${root} figure.max .source{grid-column:2;grid-row:1;display:flex;min-height:0;border-left:1px solid var(--ink)}
${root} figure.max .source textarea{flex:1;height:100%;min-height:0;resize:none;border:0}
${root} figure.max::before{display:none}
${root} :focus-visible{outline:2px solid var(--ink);outline-offset:2px}
${root}[data-fill] figure{height:100%;display:flex;flex-direction:column;min-height:0}
${root}[data-fill] figure .flow-board{flex:1;min-height:0}
${root}[data-fill] details{max-height:45%;overflow:auto}
${root}:not([data-fill]) .flow-sheet:not([data-max="true"]){height:26rem}
${root}:not([data-fill]) .flow-sheet[data-still]:not([data-max="true"]){height:var(--board-height,26rem)}
${root} .flow-sheet[data-dsl-max]:not([data-max="true"]) .toolbar,${root} .flow-sheet[data-dsl-max]:not([data-max="true"]) > small{display:none}
${root}[data-fill] .flow-sheet .stage{border:0;margin:0}
${root} .flow-sheet[data-still]:not([data-max="true"]) .canvas-wrap,${root} .flow-sheet[data-still]:not([data-max="true"]) .flow-board{touch-action:auto;user-select:auto}
${root} .flow-sheet[data-still]:not([data-max="true"]) > small{display:none}
${root} .flow-sheet[data-still] .flow-board,${root} .flow-sheet[data-still] .flow-board *{cursor:grab}
${root} .flow-sheet[data-still] .flow-board:active,${root} .flow-sheet[data-still] .flow-board:active *{cursor:grabbing}
${root} .flow-sheet[data-still] [data-node]:not([data-link]){pointer-events:none}
${root} .flow-sheet[data-still] [data-link],${root} .flow-sheet[data-still] [data-link] *{cursor:pointer}
${root} .flow-sheet[data-still] [data-link] text{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}
${root} .flow-sheet[data-still] [data-link] [data-node-face]{transition:fill .12s}
${root} .flow-sheet[data-still] [data-link]:is(:hover,:focus-visible) [data-node-face]{fill:color-mix(in srgb,var(--ink) 24%,var(--paper)) !important}
${root} .flow-sheet[data-still] [data-link]:is(:hover,:focus-visible) text{text-decoration:none}
${root} .flow-sheet[data-still] [data-link]:focus-visible{outline:none}
${root} .flow-sheet[data-still] [data-link][data-opened] [data-node-face]{fill:color-mix(in srgb,var(--ink) 82%,var(--paper)) !important}
${root} .flow-sheet[data-still] [data-link][data-opened] text{fill:var(--paper) !important;text-decoration:none}
${root} .flow-sheet .${btnLinkClass}{position:absolute;right:48px;bottom:12px;z-index:2;height:32px;font-size:12px;line-height:1}
${root} .flow-sheet[data-max="true"] .${btnLinkClass}{right:12px}
${root} .flow-sheet{height:100%;display:flex;flex-direction:column;min-height:0;padding-bottom:8px}
${sheetCss}
`;
