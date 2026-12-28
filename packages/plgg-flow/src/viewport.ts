import {
  crossingRuns,
  crossingSpans,
} from "plgg-flow/wireDepth";
import {
  engineView,
  spatialDrawing,
  type SheetTarget,
} from "plgg-flow/engineView";
import { drawScenery } from "plgg-flow/scenery";
import {
  anchorOf,
  depthCue,
  footprintStyle,
  dropStyle,
} from "plgg-flow/depthCue";
import { move } from "plgg-flow/wireGeometry";
import { lazyLayer } from "plgg-flow/lazyLayer";
import {
  grid,
  labelLines,
  labelWidth,
  lineHeight,
  nodeSize,
} from "plgg-flow/nodeSize";
import {
  type Side,
  type Wire,
  wireGraph,
} from "plgg-flow/wiring";
import {
  projectSocket,
  portPosition,
  projectNodeBody,
  bodyDepth,
} from "plgg-flow/nodeBody";
import { insideLasso } from "plgg-flow/constraints";
import { annotationView } from "plgg-flow/annotationView";
import {
  some,
  none,
  isSome,
  type Option,
} from "plgg";
import {
  pickPlane,
  unproject,
  facingXYPlane,
  projectLayer,
  project,
  projectedScale,
  worldDelta,
  pan,
  zoomAt,
  type Camera,
  type Point,
  type Point3,
} from "plgg-board";
import {
  el,
  lazy,
  attr,
  key,
  text,
  onEvent,
  svgViewport,
  type Html,
} from "plgg-view";
import { sectionGraph } from "plgg-flow/spatial";
import { spatialGuides } from "plgg-flow/spatialView";
import { polylineSampler } from "plgg-flow/polyline";
import {
  midpoint,
  distance,
  type Pinch,
} from "plgg-flow/gesture";
import {
  edgeIndex,
  portsFor,
  type Port,
} from "plgg-flow/connections";
import {
  encloseTrays,
  groupLoads,
  visibleScene,
} from "plgg-flow/hierarchy";
import {
  releasePointer,
  renameLabel,
  insertOnEdge,
  replaceEndpoint,
  settleOrbit,
  beginStroke,
  movePointer,
  wheelZoom,
  orbitByDrag,
  selectNodes,
  selectArea,
  selectedEdges,
  chooseEdges,
  quietMarked,
  selectedNodes,
  zoom,
  moveConstrainedSelection,
  fitFlow,
  connect,
  disconnect,
  deleteSelected,
  frameOf,
  type Edge,
  type Flow,
  type Change,
  type FlowNode,
  type Drag,
  type Cap,
  capAt,
} from "plgg-flow/model";
const local = (
  svg: SVGGraphicsElement,
  event: MouseEvent,
): Option<Point> => {
  const matrix = svg.getScreenCTM();
  return matrix
    ? some(
        new DOMPoint(
          event.clientX,
          event.clientY,
        ).matrixTransform(matrix.inverse()),
      )
    : none();
};
const a = (
  name: string,
  value: string | number,
) => attr(name, String(value));
// The lattice lives on the back plane of the diagram. Depth stems connect
// each billboard to its footprint, preserving the same camera on all layers.
const groundHeight = -190;
export const groundSide = (
  camera: Camera,
): "above" | "below" | "level" => {
  const facing = facingXYPlane(
    camera,
    groundHeight,
  );
  return Math.abs(facing) < 0.035
    ? "level"
    : facing > 0
      ? "above"
      : "below";
};
const onGround = (
  camera: Camera,
  x: number,
  y: number,
) => project(camera)({ x, y, z: groundHeight });
const groundBounds = (flow: Flow) => {
  const corners = flow.frame
    ? [0, flow.frame.x].flatMap((x) =>
        [0, frameOf(flow).y].flatMap((y) => {
          const hit = pickPlane(
            flow.camera,
            { x, y },
            "z",
            groundHeight,
          );
          return isSome(hit) ? [hit.content] : [];
        }),
      )
    : [];
  return {
    left: Math.min(
      -640,
      ...corners.map((p) => p.x),
    ),
    right: Math.max(
      640,
      ...corners.map((p) => p.x),
    ),
    top: Math.min(
      -640,
      ...corners.map((p) => p.y),
    ),
    bottom: Math.max(
      640,
      ...corners.map((p) => p.y),
    ),
  };
};
const groundSurface = (
  flow: Flow,
): Html<Change> => {
  const { camera } = flow;
  const { left, right, top, bottom } =
    groundBounds(flow);
  const at = (x: number, y: number) =>
    onGround(camera, x, y);
  const side = groundSide(camera);
  const perimeter = [
    at(left, top),
    at(right, top),
    at(right, bottom),
    at(left, bottom),
  ]
    .map((p) => p.x + "," + p.y)
    .join(" ");
  return el(
    "polygon",
    [
      a("class", "ground-surface"),
      a("points", perimeter),
      a(
        "fill",
        side === "above"
          ? "#dde7d4"
          : side === "below"
            ? "#e4cbba"
            : "#dad8c5",
      ),
      a(
        "stroke",
        side === "below" ? "#b39884" : "#a6baa3",
      ),
      a("pointer-events", "none"),
    ],
    [],
  );
};
const worldGrid = (flow: Flow): Html<Change> => {
  const { camera } = flow;
  const { left, right, top, bottom } =
    groundBounds(flow);
  const at = (x: number, y: number) =>
    onGround(camera, x, y);
  const side = groundSide(camera);
  const line = (u: Point, v: Point) =>
    `M${u.x} ${u.y}L${v.x} ${v.y}`;
  const lines = (major: boolean) => {
    const ticks = (low: number, high: number) => {
      const span = high - low;
      if (
        !major &&
        Math.floor(high / grid) -
          Math.ceil(low / grid) +
          1 >
          160
      )
        return [];
      const unit = major ? 4 * grid : grid;
      const step =
        unit *
        Math.max(
          1,
          Math.ceil((span / unit + 1) / 160),
        );
      return Array.from(
        {
          length: Math.max(
            0,
            Math.floor(high / step) -
              Math.ceil(low / step) +
              1,
          ),
        },
        (_, i) =>
          (Math.ceil(low / step) + i) * step,
      ).filter(
        (n) => major || n % (4 * grid) !== 0,
      );
    };
    const d = [
      ...ticks(left, right).map((x) =>
        line(at(x, top), at(x, bottom)),
      ),
      ...ticks(top, bottom).map((y) =>
        line(at(left, y), at(right, y)),
      ),
    ].join("");
    return el<Change>(
      "path",
      [
        a("class", "world-grid"),
        a("d", d),
        a("fill", "none"),
        a(
          "stroke",
          side === "below"
            ? "#c3a48f"
            : "#b5c8b1",
        ),
        a("stroke-opacity", major ? 1 : 0.4),
      ],
      [],
    );
  };
  return el(
    "g",
    [a("pointer-events", "none")],
    [
      ...(grid * camera.scale >= 6
        ? [lines(false)]
        : []),
      lines(true),
    ],
  );
};
const surfaceLayer = lazyLayer();
const gridLayer = lazyLayer();
const footprintLayer = lazyLayer();
const waypointLayer = lazyLayer();
const footprint = (
  camera: Camera,
  n: FlowNode,
): Html<Change> => {
  const at = (x: number, y: number) =>
    onGround(camera, x, y);
  const p = at(n.position.x, n.position.y);
  const footprint = [
    [-24, -8],
    [24, -8],
    [24, 8],
    [-24, 8],
  ]
    .map(([x = 0, y = 0]) =>
      at(n.position.x + x, n.position.y + y),
    )
    .map((v) => v.x + "," + v.y)
    .join(" ");
  return el(
    "g",
    [
      a("pointer-events", "none"),
      a(
        "opacity",
        Number(camera.perspective ?? 0),
      ),
    ],
    [
      el(
        "polygon",
        [
          a("points", footprint),
          a("fill", "#8eada4"),
          a("opacity", 0.28),
        ],
        [],
      ),
      el(
        "circle",
        [
          a("cx", p.x),
          a("cy", p.y),
          a("r", 2.8),
          a("fill", "#71958a"),
        ],
        [],
      ),
    ],
  );
};
/** Turned off the front, each node is anchored to the
 * ground grid: a soft footprint under it and a thin drop
 * line down to it, both stronger the more it turns. */
const groundAnchors = (
  camera: Camera,
  nodes: readonly FlowNode[],
): Html<Change> => {
  const cue = depthCue(camera);
  const anchor = anchorOf(
    project(camera),
    groundHeight,
  );
  const anchors =
    cue === 0 || groundSide(camera) === "level"
      ? []
      : nodes
          .filter(
            (n) => !(n.group && !n.collapsed),
          )
          .map((n) =>
            anchor(
              n.position,
              nodeSize(n),
              bodyDepth(n),
            ),
          );
  return el(
    "g",
    [
      a("pointer-events", "none"),
      a("opacity", cue.toFixed(3)),
    ],
    anchors.flatMap((x) => [
      el(
        "polygon",
        [
          a("style", footprintStyle),
          a("points", polygonPoints(x.footprint)),
        ],
        [],
      ),
      el(
        "path",
        [
          a("style", dropStyle),
          a(
            "d",
            `M${x.drop[0].x} ${x.drop[0].y}L${x.drop[1].x} ${x.drop[1].y}`,
          ),
        ],
        [],
      ),
    ]),
  );
};
const depthStems = (
  camera: Camera,
  nodes: Flow["nodes"],
  parents: ReadonlyMap<string, FlowNode>,
) => {
  const at = project(camera);
  const stems = nodes
    .map((n) => {
      const parent =
        n.parent === undefined
          ? undefined
          : parents.get(n.parent);
      const p = at({
          ...n.position,
          z: parent?.group
            ? parent.position.z
            : groundHeight,
        }),
        q = project(camera)(n.position);
      return `M${p.x} ${p.y}L${q.x} ${q.y}`;
    })
    .join("");
  return el(
    "path",
    [
      a("class", "depth-stems"),
      a(
        "opacity",
        camera.pitch || camera.yaw
          ? 1
          : Number(camera.perspective ?? 0),
      ),
      a("d", stems),
      a("stroke", "#83a9a0"),
      a("stroke-dasharray", "3 4"),
      a("pointer-events", "none"),
    ],
    [],
  );
};
export type ViewRegistry = Readonly<{
  cull?: boolean;
  nodes?: ReadonlyMap<
    string,
    (node: FlowNode, state: Flow) => Html<Change>
  >;
  edgeLabels?: ReadonlyMap<
    string,
    (edge: Edge, state: Flow) => Html<Change>
  >;
}>;
const routedScene = (state: Flow) => {
  const whole = visibleScene(
    state,
    state.isolatedBranch,
  );
  const clipped = sectionGraph(
    {
      nodes: whole.nodes,
      edges: whole.edges.map((e) => e.edge),
    },
    state.spatial?.section,
  );
  const visibleEdges = new Set(clipped.edges);
  const scene = {
    nodes: clipped.nodes,
    edges: whole.edges.filter((e) =>
      visibleEdges.has(e.edge),
    ),
  };
  const wires = wireGraph(
    clipped,
    isSome(state.drag) &&
      state.drag.content.mode === "node" &&
      state.drag.content.node !== undefined
      ? { draggedNode: state.drag.content.node }
      : {},
  );
  return { scene, wires };
};
const sceneCache = new WeakMap<
  Flow["nodes"],
  {
    edges: Flow["edges"];
    branch: Flow["isolatedBranch"];
    overview: boolean;
    draggedNode: string | undefined;
    section: Parameters<typeof sectionGraph>[1];
    layout: ReturnType<typeof routedScene>;
  }
>();
// Visibility can synthesize edges; keep their identities across preview frames.
const viewportLayout = (state: Flow) => {
  const known = sceneCache.get(state.nodes);
  const section = state.spatial?.section,
    branch = state.isolatedBranch;
  const overview = Boolean(
    state.spatial?.overview &&
    state.camera.scale < 0.5,
  );
  const draggedNode =
    isSome(state.drag) &&
    state.drag.content.mode === "node"
      ? state.drag.content.node
      : undefined;
  if (
    known &&
    known.draggedNode === draggedNode &&
    known.edges === state.edges &&
    known.section === section &&
    known.branch === branch &&
    known.overview === overview
  )
    return known.layout;
  const layout = routedScene(state);
  sceneCache.set(state.nodes, {
    edges: state.edges,
    draggedNode,
    section,
    branch,
    overview,
    layout,
  });
  return layout;
};
type Layer = {
  depth: number;
  chosen?: boolean;
  arrow?: boolean;
  html: Html<Change>;
};
// Key the direct children so painter-order changes move their lazy subtrees.
const keyedLayer = (
  id: string,
  layer: Layer,
): Layer => ({
  ...layer,
  html: el("g", [key(id)], [layer.html]),
});
const deferred = (build: () => Html<Change>) =>
  build();
const layerMemo = <T>() =>
  new WeakMap<
    object,
    { inputs: unknown[]; value: T }
  >();
const bodies = new WeakMap<
  FlowNode,
  {
    camera: Camera;
    solid: ReturnType<typeof projectNodeBody>;
  }
>();
const polygonPoints = (
  points: readonly Point[],
) => points.map((p) => p.x + "," + p.y).join(" ");
const trayFrames = new WeakMap<
  Flow["nodes"],
  Flow["nodes"]
>();
const socketRadius = 2.5;
// A curve wire that had to go round a card arrives as a
// polyline of straight runs with tight corners. Its
// corners are found (the run simplified to within a few
// units) and each one is eased through, so the detour
// reads with the same soft line as every other curve.
const simplify = (
  pts: readonly { x: number; y: number }[],
  tolerance: number,
): { x: number; y: number }[] => {
  if (pts.length < 3) return [...pts];
  const first = pts[0]!,
    last = pts[pts.length - 1]!;
  const dx = last.x - first.x,
    dy = last.y - first.y,
    length = Math.hypot(dx, dy) || 1;
  let far = 0,
    at = 0;
  pts.forEach((p, i) => {
    const d =
      Math.abs(
        dy * (p.x - first.x) -
          dx * (p.y - first.y),
      ) / length;
    if (d > far) {
      far = d;
      at = i;
    }
  });
  if (far <= tolerance) return [first, last];
  return [
    ...simplify(
      pts.slice(0, at + 1),
      tolerance,
    ).slice(0, -1),
    ...simplify(pts.slice(at), tolerance),
  ];
};
// A sampled wire that is still turning as it reaches its
// card ends instead on a short straight run square into
// the face, so its end mark points along what is drawn
const squaredEnd = <
  P extends { x: number; y: number },
>(
  pts: readonly P[],
  side: Side,
): readonly P[] => {
  const last = pts[pts.length - 1];
  if (!last || pts.length < 4) return pts;
  const normal = {
    top: { x: 0, y: -1 },
    bottom: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  }[side];
  const k = 10;
  const stem = {
    ...last,
    x: last.x + normal.x * k,
    y: last.y + normal.y * k,
  };
  // the trailing samples the stem replaces: those nearer
  // the face than the stem's far end
  const outside = (p: P) =>
    (p.x - last.x) * normal.x +
      (p.y - last.y) * normal.y >
    k;
  const back = pts
    .slice()
    .reverse()
    .findIndex(outside);
  const head =
    back < 0
      ? []
      : pts.slice(0, pts.length - back);
  return head.length < 2
    ? pts
    : [...head, stem, last];
};
const smoothStroke = (
  pts: readonly { x: number; y: number }[],
  ends: readonly [Side, Side],
) => {
  const bent = simplify(pts, 4);
  // keep a straight stem at both ends, so a wire meets
  // its face square and its end mark points along it
  // each end leaves square off its face, so a wire
  // meets its node straight and its end mark points
  // along it
  const out: Record<
    Side,
    { x: number; y: number }
  > = {
    top: { x: 0, y: -1 },
    bottom: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };
  const stem = (
    end: { x: number; y: number },
    side: Side,
    room: { x: number; y: number },
  ) => {
    const k = Math.min(
      16,
      Math.hypot(room.x - end.x, room.y - end.y) /
        2,
    );
    return {
      x: end.x + out[side].x * k,
      y: end.y + out[side].y * k,
    };
  };
  if (bent.length < 3)
    return pts
      .map(
        (p, i) =>
          (i ? "L" : "M") + p.x + " " + p.y,
      )
      .join("");
  const first = bent[0]!,
    last = bent[bent.length - 1]!;
  // the curve runs between the two stems; each stem is
  // a straight run into its face
  const s0 = stem(first, ends[0], bent[1]!),
    s1 = stem(
      last,
      ends[1],
      bent[bent.length - 2]!,
    );
  // corners a few pixels off a stem's line are drawn
  // on it, so the stem runs on straight instead of
  // easing into a faint S
  const near = (
    c: { x: number; y: number },
    s: { x: number; y: number },
    side: Side,
  ) =>
    side === "top" || side === "bottom"
      ? Math.abs(c.x - s.x) < 12
      : Math.abs(c.y - s.y) < 12;
  const put = (
    c: { x: number; y: number },
    s: { x: number; y: number },
    side: Side,
  ) =>
    side === "top" || side === "bottom"
      ? { x: s.x, y: c.y }
      : { x: c.x, y: s.y };
  const run = (
    cs: readonly { x: number; y: number }[],
    s: { x: number; y: number },
    side: Side,
  ) => {
    const n = cs.findIndex(
      (c) => !near(c, s, side),
    );
    const k = n < 0 ? cs.length : n;
    return [
      ...cs
        .slice(0, k)
        .map((c) => put(c, s, side)),
      ...cs.slice(k),
    ];
  };
  const inner = run(
    run(bent.slice(1, -1), s0, ends[0]).reverse(),
    s1,
    ends[1],
  ).reverse();
  const corners = [s0, ...inner, s1];
  const parts = [
    "M" + first.x + " " + first.y,
    "L" + corners[0]!.x + " " + corners[0]!.y,
  ];
  // each corner turns on a small fixed radius, so a
  // branch keeps its trunk until the bend and does not
  // peel away early
  const toward = (
    from: { x: number; y: number },
    to: { x: number; y: number },
    k: number,
  ) => {
    const len = Math.hypot(
      to.x - from.x,
      to.y - from.y,
    );
    return len
      ? {
          x: from.x + ((to.x - from.x) / len) * k,
          y: from.y + ((to.y - from.y) / len) * k,
        }
      : from;
  };
  for (let i = 1; i < corners.length - 1; i++) {
    const prev = corners[i - 1]!,
      c = corners[i]!,
      next = corners[i + 1]!;
    const half = (
      p: { x: number; y: number },
      end: boolean,
    ) =>
      Math.hypot(p.x - c.x, p.y - c.y) /
      (end ? 1 : 2);
    const r = Math.min(
      12,
      half(prev, i === 1),
      half(next, i === corners.length - 2),
    );
    const before = toward(c, prev, r),
      after = toward(c, next, r);
    parts.push(
      "L" + before.x + " " + before.y,
      "Q" +
        c.x +
        " " +
        c.y +
        " " +
        after.x +
        " " +
        after.y,
    );
  }
  const tail = corners[corners.length - 1]!;
  parts.push(
    "L" + tail.x + " " + tail.y,
    "L" + last.x + " " + last.y,
  );
  return parts.join("");
};
// The mark at a wire's end, drawn with its tip at the
// origin and its body back along the wire (toward -x).
// A hollow mark is filled with paper so the wire under
// it does not show through.
const capShapes: Record<
  Exclude<Cap, "none">,
  Readonly<{
    tag: "polygon" | "polyline" | "circle";
    geometry: readonly (readonly [
      string,
      string,
    ])[];
    filled: boolean;
    closed: boolean;
  }>
> = {
  arrow: {
    tag: "polygon",
    geometry: [["points", "0,0 -9,-4 -9,4"]],
    filled: true,
    closed: true,
  },
  open: {
    tag: "polyline",
    geometry: [["points", "-9,-4.5 0,0 -9,4.5"]],
    filled: false,
    closed: false,
  },
  triangle: {
    tag: "polygon",
    geometry: [["points", "0,0 -11,-6 -11,6"]],
    filled: false,
    closed: true,
  },
  diamond: {
    tag: "polygon",
    geometry: [
      ["points", "0,0 -7,-4.5 -14,0 -7,4.5"],
    ],
    filled: false,
    closed: true,
  },
  "filled-diamond": {
    tag: "polygon",
    geometry: [
      ["points", "0,0 -7,-4.5 -14,0 -7,4.5"],
    ],
    filled: true,
    closed: true,
  },
  dot: {
    tag: "circle",
    geometry: [
      ["cx", "-4"],
      ["cy", "0"],
      ["r", "4"],
    ],
    filled: true,
    closed: true,
  },
  circle: {
    tag: "circle",
    geometry: [
      ["cx", "-5"],
      ["cy", "0"],
      ["r", "4.5"],
    ],
    filled: false,
    closed: true,
  },
  bar: {
    tag: "polyline",
    geometry: [["points", "-4,-6 -4,6"]],
    filled: false,
    closed: false,
  },
  crow: {
    tag: "polyline",
    geometry: [
      ["points", "0,-6 -11,0 0,6 -11,0 0,0"],
    ],
    filled: false,
    closed: false,
  },
};
const capMark = (
  cap: Exclude<Cap, "none">,
  side: "start" | "end",
  tone: string,
  transform: string,
) => {
  const shape = capShapes[cap];
  const ink = tone
    ? "var(--pencil,gray)"
    : "#426f71";
  return el<Change>(
    shape.tag,
    [
      a("data-arrow", side),
      ...(tone ? [a("class", tone.trim())] : []),
      a("transform", transform),
      a("data-cap", cap),
      ...shape.geometry.map(([k, v]) => a(k, v)),
      a(
        "fill",
        shape.filled
          ? ink
          : shape.closed
            ? "var(--paper,#fff)"
            : "none",
      ),
      ...(shape.filled
        ? []
        : [
            a("stroke", ink),
            a("stroke-width", 1.25),
            a("stroke-linejoin", "round"),
            a(
              "vector-effect",
              "non-scaling-stroke",
            ),
          ]),
      a("pointer-events", "none"),
    ],
    [],
  );
};
const nodeLayers = layerMemo<Layer>();
const wireLayers = layerMemo<Layer[]>();
const matches = (
  old: unknown[],
  next: unknown[],
) =>
  old.length === next.length &&
  old.every((v, i) => v === next[i]);
const defaultLabel = (
  node: FlowNode,
): Html<Change> => {
  const lines = labelLines(node.label);
  return lines.length === 1
    ? el(
        "text",
        [a("text-anchor", "middle"), a("y", 5)],
        [text(node.label)],
      )
    : el(
        "text",
        [a("text-anchor", "middle")],
        lines.map((line, i) =>
          el(
            "tspan",
            [
              a("x", 0),
              a(
                "y",
                5 +
                  (i - (lines.length - 1) / 2) *
                    lineHeight,
              ),
            ],
            [text(line)],
          ),
        ),
      );
};
// A drawn cubic ends in a short straight run along the
// target's normal, so the wire meets its arrowhead
// head-on instead of still bending under it. An arch
// back into its own side passes no side and stays whole.
const curveStroke = (
  source: Point3,
  controls: readonly Point3[],
  target: Point3,
  side: Side | undefined,
): Point3[] => {
  const [p1, p2] = controls;
  if (
    !side ||
    !p1 ||
    !p2 ||
    controls.length !== 2
  )
    return [source, ...controls, target];
  const arm = Math.hypot(
    p2.x - target.x,
    p2.y - target.y,
  );
  const stub = Math.min(16, arm / 3);
  const end = {
    ...move(target, side, stub),
    z: target.z,
  };
  return [source, p1, p2, end, target];
};
const scrollHint = (hint: number, frame: Point) =>
  el<Change>(
    "g",
    [
      key("hint" + hint),
      a("class", "scroll-hint"),
      a("pointer-events", "none"),
      a("opacity", 0),
    ],
    [
      el(
        "animate",
        [
          a("attributeName", "opacity"),
          a("values", "1;1;0"),
          a("keyTimes", "0;0.7;1"),
          a("dur", "1.6s"),
          a("fill", "freeze"),
        ],
        [],
      ),
      el(
        "rect",
        [
          a("width", frame.x),
          a("height", frame.y),
          a("fill", "#000"),
          a("fill-opacity", 0.45),
        ],
        [],
      ),
      el(
        "text",
        [
          a("x", frame.x / 2),
          a("y", frame.y / 2),
          a("text-anchor", "middle"),
          a("dominant-baseline", "middle"),
          a("font-size", 18),
          a("fill", "var(--paper,#fff)"),
        ],
        [text("⌘（Ctrl）＋スクロールで拡大縮小")],
      ),
    ],
  );
const emptyPreview = () =>
  el<Change>(
    "g",
    [key("connection-preview")],
    [],
  );
const hoverLabels = new WeakMap<
  SVGSVGElement,
  { id: string; leave: Change | undefined }
>();
export const placedLabels = (flow: Flow) => {
  const { scene, wires } = viewportLayout(flow);
  return engineView(
    flow,
    scene.nodes,
    scene.edges,
    wires,
    defaultLabel,
  ).placed;
};
export const drawFlow = (
  flow: Flow,
  renderLabel: (
    node: FlowNode,
  ) => Html<Change> = defaultLabel,
  registry: ViewRegistry = {},
): Html<Change> => {
  const framed =
    trayFrames.get(flow.nodes) ??
    encloseTrays(flow.nodes);
  trayFrames.set(flow.nodes, framed);
  const state =
    framed === flow.nodes
      ? flow
      : { ...flow, nodes: framed };
  const frame = frameOf(state);
  const { scene, wires } = viewportLayout(state);
  const engine = spatialDrawing(state, wires)
    ? engineView(
        state,
        scene.nodes,
        scene.edges,
        wires,
        (n) =>
          (
            registry.nodes?.get(n.type ?? "") ??
            renderLabel
          )(n, state),
      )
    : undefined;
  const scenery = engine
    ? []
    : (state.scenery ?? []).map((s) =>
        drawScenery(s, state.camera),
      );
  const drawing = {
    nodes: scene.nodes,
    ...(state.scenery && {
      scenery: state.scenery,
    }),
  };
  const ports = portsFor(state);
  const routes = new Map(
    wires.map((w) => [w.edge, w]),
  );
  type Socket = {
    point: Point3;
    handle: string | undefined;
    direction: Port["direction"];
  };
  const attachments = new Map<
    string,
    Partial<Record<Side, Socket[]>>
  >();
  for (const w of wires)
    for (const direction of [
      "source",
      "target",
    ] satisfies Port["direction"][]) {
      const side =
        direction === "source"
          ? w.sourceSide
          : w.targetSide;
      const id = w.edge[direction];
      const sockets = attachments.get(id) ?? {};
      const point = w[direction];
      const list = sockets[side] ?? [];
      const index = list.findIndex(
        (v) =>
          v.point.x === point.x &&
          v.point.y === point.y &&
          v.point.z === point.z,
      );
      if (
        index < 0 ||
        (direction === "source" &&
          list[index]?.direction === "target")
      ) {
        list[index < 0 ? list.length : index] = {
          point,
          direction,
          handle:
            direction === "source"
              ? w.edge.sourceHandle
              : w.edge.targetHandle,
        };
        sockets[side] = list;
        attachments.set(id, sockets);
      }
    }
  const chosen = new Set(selectedNodes(state));
  const at = project(state.camera);
  const projected = (
    engine
      ? scene.nodes.map((item) => ({
          item,
          point: at(item.position),
        }))
      : projectLayer(
          state.camera,
          (n: FlowNode) => n.position,
        )(scene.nodes)
  ).map(({ item, point }) => {
    const scale = projectedScale(
      state.camera,
      point.z,
    );
    return {
      ...item,
      item,
      p: point,
      scale,
    };
  });
  const lookup = new Map(
    projected.map((n) => [n.id, n]),
  );
  const hitTarget = (
    element: Element | null,
    point: Point,
  ): SheetTarget => {
    const dot = element?.closest("[data-port]");
    const port = dot?.getAttribute("data-port");
    const side = dot?.getAttribute("data-side");
    if (
      port &&
      dot &&
      (side === "top" ||
        side === "bottom" ||
        side === "left" ||
        side === "right")
    ) {
      const node = lookup.get(port);
      if (node)
        return {
          port: {
            node: port,
            direction:
              dot.getAttribute(
                "data-direction",
              ) === "target"
                ? "target"
                : "source",
            handle:
              dot.getAttribute("data-handle") ??
              undefined,
            point:
              attachments.get(port)?.[side]?.[
                Number(
                  dot.getAttribute(
                    "data-socket-index",
                  ) ?? -1,
                )
              ]?.point ??
              portPosition(
                node,
                side,
                Number(
                  dot.getAttribute("data-offset"),
                ),
              ),
          },
        };
    }
    const handle = element
      ?.closest("[data-group-handle]")
      ?.getAttribute("data-group-handle");
    if (handle) return { node: handle };
    const wire = element?.closest(
      "[data-wire-control],[data-wire-label]",
    );
    if (wire) {
      const edge =
        state.edges[
          Number(
            wire.getAttribute(
              "data-wire-control",
            ) ??
              wire.getAttribute(
                "data-wire-label",
              ),
          )
        ];
      if (edge) return { edge };
    }
    const node = element
      ?.closest("[data-node]")
      ?.getAttribute("data-node");
    return node
      ? { node }
      : (engine?.hit(point) ?? {});
  };
  const cull =
    registry.cull ??
    projected.length + scene.edges.length > 500;
  const drawNodes = !cull
    ? projected
    : projected.filter((n) => {
        const w =
            (nodeSize(n).width * n.scale) / 2 +
            48,
          h =
            (nodeSize(n).height * n.scale) / 2 +
            48;
        return (
          n.p.x + w >= 0 &&
          n.p.x - w <= frame.x &&
          n.p.y + h >= 0 &&
          n.p.y - h <= frame.y
        );
      });
  const parents = new Map(
    state.nodes.map((n) => [n.id, n]),
  );
  const counts = new Map(
    drawNodes.some((n) => n.collapsed)
      ? groupLoads(state).map((g) => [
          g.id,
          g.cards,
        ])
      : [],
  );
  const active =
    state.activeEdge &&
    state.edges[
      edgeIndex(state.edges, state.activeEdge)
    ];
  const activeRoute =
    active &&
    routes.get(
      scene.edges.find(
        (e) => e.original === active,
      )?.edge ?? active,
    );
  const endpoint = isSome(state.drag)
    ? state.drag.content.endpoint
    : undefined;
  const picked = new Set(
    selectedEdges(state).map(
      (e) =>
        state.edges[edgeIndex(state.edges, e)],
    ),
  );
  const sockets = (
    n: (typeof projected)[number],
    accepts: (side: Side) => boolean,
    editing: boolean,
  ) =>
    (
      [
        "right",
        "left",
        "top",
        "bottom",
      ] satisfies Side[]
    ).flatMap((side) => {
      if (!accepts(side)) return [];
      const usedSockets = attachments.get(n.id)?.[
        side
      ] ?? [undefined];
      return usedSockets.flatMap(
        (used, index) => {
          const connecting = isSome(state.source),
            canConnect =
              n.connectable !== false &&
              (chosen.has(n.id) || connecting);
          if (
            editing !== canConnect ||
            (!used && !canConnect)
          )
            return [];
          // where arrows arrive, the arrowhead is the mark:
          // no dot under it
          if (
            !canConnect &&
            used?.direction === "target"
          )
            return [];
          const direction =
            endpoint?.end ??
            (canConnect
              ? connecting
                ? "target"
                : "source"
              : (used?.direction ?? "source"));
          const handle =
            used?.direction === direction
              ? used.handle
              : ports
                  .get(n.id)
                  ?.find(
                    (p) =>
                      p.direction === direction,
                  )?.id;
          const description = n.ports?.find(
            (p) =>
              p.direction === direction &&
              p.id === handle,
          )?.description;
          const title =
            (handle ?? direction) +
            (description
              ? " — " + description
              : "");
          const offset = 0;
          const socket =
            used &&
            (engine || (n.group && !n.collapsed))
              ? project(state.camera)(used.point)
              : projectSocket(
                  n,
                  state.camera,
                  side,
                  offset,
                );
          const x = (socket.x - n.p.x) / n.scale,
            y = (socket.y - n.p.y) / n.scale;
          // A socket is a ball on the box's flank: it
          // looks round from every side, so wires
          // never lose their ends when the view turns.
          const control = el<Change>(
            "circle",
            [
              a("data-port", n.id),
              a("data-side", side),
              ...((engine || n.group) && used
                ? [a("data-socket-index", index)]
                : []),
              a("data-offset", offset),
              a("data-direction", direction),
              ...(handle === undefined
                ? []
                : [a("data-handle", handle)]),
              a("cy", y),
              a("tabindex", 0),
              a("role", "button"),
              a(
                "aria-label",
                n.label + " " + title,
              ),
              a("cx", x),
              a("stroke", "#215f57"),
              a("r", socketRadius),
              a(
                "fill",
                isSome(state.source) &&
                  state.source.content === n.id
                  ? "#ed623a"
                  : direction === "source"
                    ? "#167b70"
                    : "#e6f4ef",
              ),
            ],
            [el("title", [], [text(title)])],
          );
          return [control];
        },
      );
    });
  const paintFlatSheet = () => {
    const turned = new Map<
      string,
      Record<Side, boolean>
    >();
    // a frame's name paints above every wire: a wire that
    // crosses it passes under, parted by the name's halo
    const frameNames: Html<Change>[] = [];
    // names already set, so a nested frame's name, whose
    // edge lies only a step under its parent's, starts
    // past the parent's name instead of under it
    // a name is never under 11px on screen, so on a board
    // shrunk into the narrowest column (about 340px) it
    // grows by this much against its 12px
    const grow = Math.max(
      1,
      (11 * frame.x) / (12 * 340),
    );
    const named: {
      id: string;
      x0: number;
      x1: number;
      y: number;
    }[] = [];
    const layers: Layer[] = drawNodes.map((n) => {
      // The projected geometry is shared by drawing and hit targets.
      const cached = bodies.get(n.item);
      const solid =
        cached?.camera === state.camera
          ? cached.solid
          : projectNodeBody(
              n,
              state.camera,
              cached?.solid.tagged,
            );
      if (cached?.solid !== solid)
        bodies.set(n.item, {
          camera: state.camera,
          solid,
        });
      if (solid.tray) {
        // the name takes the first stretch of the top
        // edge that no wire crosses (the name is set at 12px
        // against the 15px the measure assumes)
        const size = nodeSize(n),
          left = n.position.x - size.width / 2,
          span =
            (labelWidth(n.label) * 12) / 15 + 8;
        const crossings = (y: number) =>
          wires.flatMap((w) =>
            [
              w.source,
              ...w.points,
              w.target,
            ].flatMap((p, k, all) => {
              const q = all[k + 1];
              if (!q || (p.y - y) * (q.y - y) > 0)
                return [];
              const x =
                p.y === q.y
                  ? p.x
                  : p.x +
                    ((y - p.y) * (q.x - p.x)) /
                      (q.y - p.y);
              return x >= left &&
                x <= left + size.width
                ? [x - left]
                : [];
            }),
          );
        const spot = (
          y: number,
          apart: boolean,
        ) => {
          const cs = crossings(y);
          const wide = apart ? span * grow : span;
          // spaced at the size it grows to (see grow)
          // only an enclosing frame's name: that is the
          // one a nested name sits a step under
          const holders = new Set<string>();
          for (
            let p = n.parent;
            p !== undefined && !holders.has(p);
            p = parents.get(p)?.parent
          )
            holders.add(p);
          const near = named.filter(
            (b) =>
              holders.has(b.id) &&
              Math.abs(b.y - y) <
                (apart ? 27 : 18),
          );
          return [
            10,
            ...cs
              .slice()
              .sort((a, b) => a - b)
              .map((c) => c + 10),
            ...near.map((b) => b.x1 + 8 - left),
            size.width - 10 - span,
          ].find(
            (x0) =>
              x0 >= 4 &&
              x0 + span <= size.width - 4 &&
              cs.every(
                (c) =>
                  c < x0 - 6 || c > x0 + wide + 2,
              ) &&
              near.every(
                (b) =>
                  left + x0 >= b.x1 + 6 ||
                  left + x0 + wide <= b.x0 - 6,
              ),
          );
        };
        // the top edge first; where wires (or a nearby
        // name) leave it no room, the bottom edge, so no
        // line runs over it; failing both, wires alone
        const top =
            n.position.y - size.height / 2,
          bottom = n.position.y + size.height / 2;
        const tries: readonly (readonly [
          number,
          boolean,
        ])[] = [
          [top, true],
          [bottom, true],
          [top, false],
          [bottom, false],
        ];
        const found = tries
          .map(([y, apart]) => ({
            y,
            x: spot(y, apart),
          }))
          .find((t) => t.x !== undefined);
        const along = found?.x ?? 10;
        const level =
          found !== undefined &&
          found.y === bottom
            ? size.height + 4
            : 4;
        named.push({
          id: n.id,
          x0: left + along,
          x1: left + along + span * grow,
          y:
            n.position.y +
            (level === 4 ? -1 : 1) *
              (size.height / 2),
        });
        // the frame's edge parts under its name: a thin bar
        // of the board's paper covers just the line beneath
        // the glyphs, with no halo blotting the wash or the
        // grid around them
        const fontSize = `font-size:max(12px,calc(${(11 * frame.x) / n.scale} * tan(atan2(1px,100cqw)) * 1px))`;
        frameNames.push(
          el<Change>(
            "g",
            [
              a("pointer-events", "none"),
              a(
                "transform",
                `translate(${n.p.x} ${n.p.y}) scale(${n.scale}) matrix(${solid.label.join(" ")})`,
              ),
            ],
            [
              el<Change>(
                "rect",
                [
                  a("x", along - 3),
                  a("y", level - 4 - 1.5),
                  a("height", 3),
                  // as long as the name, at whatever size
                  // it is drawn
                  a(
                    "style",
                    `${fontSize};width:calc(${labelWidth(n.label) / 15}em + 6px);fill:var(--paper)`,
                  ),
                ],
                [],
              ),
              el<Change>(
                "text",
                [
                  a("class", "tray-label"),
                  // never under 11px on screen, however
                  // far the page shrinks the board: the
                  // board's width is read off its container
                  a(
                    "style",
                    `${fontSize};stroke:none`,
                  ),
                  a("x", along),
                  a("y", level),
                ],
                [text(n.label)],
              ),
            ],
          ),
        );
      }
      const render =
        registry.nodes?.get(n.type ?? "") ??
        renderLabel;
      // A socket sits on its flank. When the camera sees
      // the opposite flank, this one faces away: its dots
      // are drawn before the faces, so the solid hides
      // them. Face-on, both flanks are silhouette edges.
      const shows = (side: string) =>
        solid.visible.some(
          (f) => f.side === side,
        );
      const away = {
        right: shows("left"),
        bottom: shows("top"),
        top: shows("bottom"),
        left: shows("right"),
      };
      turned.set(n.id, away);
      const drag = isSome(state.drag)
        ? state.drag.content
        : undefined;
      const original = drag?.originalFrames?.get(
        n.id,
      );
      const extent =
        (drag?.mode === "frame" &&
          drag.node === n.id) ||
        (drag?.mode === "node" &&
          original &&
          (original.width !== n.width ||
            original.height !== n.height));
      const quiet =
        (n.quiet || quietMarked(state, n.id)) &&
        state.hoveredNode !== n.id &&
        !chosen.has(n.id);
      const inputs = [
        extent,
        n.link,

        state.camera,
        quiet,
        state.hoveredNode === n.id,
        chosen.has(n.id),
        state.spatial?.depthColor,
        isSome(state.source),
        isSome(state.source) &&
          state.source.content === n.id,
        counts.get(n.id),
        render,
        registry.nodes?.has(n.type ?? "")
          ? state
          : undefined,
        ports
          .get(n.id)
          ?.find((p) => p.direction === "source")
          ?.id,
        ports
          .get(n.id)
          ?.find((p) => p.direction === "target")
          ?.id,
        ...(
          [
            "right",
            "left",
            "top",
            "bottom",
          ] satisfies Side[]
        ).flatMap((side) => {
          return (
            attachments.get(n.id)?.[side] ?? []
          ).flatMap((used) => [
            side,
            used.direction,
            used.handle,
            used.point.x,
            used.point.y,
            used.point.z,
          ]);
        }),
      ];
      const old = nodeLayers.get(n.item);
      if (old && matches(old.inputs, inputs))
        return old.value;
      // A socket earns its dot by carrying a wire; a bare
      // one shows only while it can take a new connection.
      const value = {
        depth: solid.depth,
        html: lazy(deferred, () =>
          el<Change>(
            "g",
            [
              a("data-node", n.id),
              ...(n.link
                ? [a("data-link", n.link)]
                : []),
              ...(state.hoveredNode === n.id
                ? [a("data-hovered", "true")]
                : []),
              ...(quiet
                ? [
                    a("class", "quiet-node"),
                    a(
                      "fill",
                      "var(--pencil,gray)",
                    ),
                  ]
                : []),
              a("tabindex", 0),
              a(
                "role",
                n.link ? "link" : "button",
              ),
              a(
                "aria-label",
                n.collapsed
                  ? n.label +
                      "（" +
                      (counts.get(n.id) ?? 0) +
                      " 枚）"
                  : n.label,
              ),
              a(
                "aria-pressed",
                String(chosen.has(n.id)),
              ),
              a(
                "transform",
                `translate(${n.p.x} ${n.p.y}) scale(${n.scale})`,
              ),
            ],
            [
              ...(solid.tray
                ? [
                    el<Change>(
                      "polygon",
                      [
                        a("data-group", n.id),
                        a(
                          "points",
                          polygonPoints(
                            solid.tray,
                          ),
                        ),
                        a(
                          "fill",
                          state.camera.pitch ||
                            state.camera.yaw
                            ? "var(--wash)"
                            : "none",
                        ),
                        a("fill-opacity", 0.4),
                        a("stroke", "var(--ink)"),
                        a(
                          "vector-effect",
                          "non-scaling-stroke",
                        ),
                        a(
                          "pointer-events",
                          "stroke",
                        ),
                        ...(extent
                          ? [
                              a(
                                "stroke-dasharray",
                                "6 4",
                              ),
                            ]
                          : []),
                      ],
                      [],
                    ),
                  ]
                : []),
              ...sockets(
                n,
                (side) => away[side],
                false,
              ),
              ...(solid.outline
                ? [
                    el<Change>(
                      "path",
                      [
                        a("d", solid.outline),
                        a("fill", "none"),
                        a(
                          "style",
                          "stroke:var(--paper,white)",
                        ),
                        a("stroke-width", 7.5),
                        a(
                          "vector-effect",
                          "non-scaling-stroke",
                        ),
                        a(
                          "stroke-linecap",
                          "round",
                        ),
                        a(
                          "pointer-events",
                          "none",
                        ),
                      ],
                      [],
                    ),
                  ]
                : []),
              ...solid.visible.map((face) =>
                el<Change>(
                  "polygon",
                  [
                    a(
                      "data-node-face",
                      face.side,
                    ),
                    a(
                      "points",
                      face.points
                        .map(
                          (p) => p.x + "," + p.y,
                        )
                        .join(" "),
                    ),
                    a(
                      "style",
                      `fill:${face.side === "front" || face.side === "back" || face.side === "top" ? "var(--paper,white)" : face.side !== "bottom" && face.points.reduce((sum, p) => sum + p.x, 0) < 0 ? "var(--wash,#f5f5f5)" : "var(--shade,#e9e9e9)"}`,
                    ),
                    a(
                      "stroke",
                      "var(--ink,black)",
                    ),
                    a("stroke-width", 0.75),
                    a(
                      "vector-effect",
                      "non-scaling-stroke",
                    ),
                    a("stroke-linejoin", "round"),
                  ],
                  [],
                ),
              ),
              ...(solid.outline
                ? [
                    el<Change>(
                      "path",
                      [
                        a("d", solid.outline),
                        a("fill", "none"),
                        a(
                          "stroke",
                          "var(--ink,black)",
                        ),
                        a("stroke-width", 1.5),
                        a(
                          "vector-effect",
                          "non-scaling-stroke",
                        ),
                        a(
                          "stroke-linecap",
                          "round",
                        ),
                        a(
                          "pointer-events",
                          "none",
                        ),
                      ],
                      [],
                    ),
                  ]
                : []),
              solid.caption && !solid.tagged
                ? el(
                    "g",
                    [
                      a(
                        "data-node-caption",
                        solid.tagged ? "tag" : "",
                      ),
                      a(
                        "transform",
                        `matrix(${solid.caption.join(" ")})`,
                      ),
                    ],
                    [
                      el(
                        "svg",
                        [
                          a(
                            "x",
                            -nodeSize(n).width /
                              2,
                          ),
                          a(
                            "y",
                            -nodeSize(n).height /
                              2,
                          ),
                          a(
                            "width",
                            nodeSize(n).width,
                          ),
                          a(
                            "height",
                            nodeSize(n).height,
                          ),
                          a(
                            "viewBox",
                            `${-nodeSize(n).width / 2} ${-nodeSize(n).height / 2} ${nodeSize(n).width} ${nodeSize(n).height}`,
                          ),
                          a("overflow", "hidden"),
                        ],
                        [render(n, state)],
                      ),
                    ],
                  )
                : el("g", [], []),
              ...(n.collapsed
                ? [
                    el(
                      "text",
                      [
                        a(
                          "text-anchor",
                          "middle",
                        ),
                        a(
                          "y",
                          nodeSize(n).height / 2 +
                            13,
                        ),
                        a("font-size", 11),
                        a(
                          "pointer-events",
                          "none",
                        ),
                      ],
                      [
                        text(
                          (counts.get(n.id) ??
                            0) + " 枚",
                        ),
                      ],
                    ),
                  ]
                : []),
              ...sockets(
                n,
                (side) => !away[side],
                false,
              ),
            ],
          ),
        ),
      };
      const layer = keyedLayer(
        "node-" + n.id,
        value,
      );
      nodeLayers.set(n.item, {
        inputs,
        value: layer,
      });
      return layer;
    });
    // Preserve the flat sheet’s socket and selection stacking.
    const solidDepth = new Map(
      drawNodes.map((n, i) => [
        n.id,
        layers[i]?.depth ?? n.p.z,
      ]),
    );
    // The stretch of wire next to a socket paints over
    // its box — unless that flank faces away, where the
    // solid hides the wire end.
    const above = (
      id: string,
      direction: Side,
      depth: number,
    ) => {
      const solid = solidDepth.get(id) ?? depth;
      return turned.get(id)?.[direction]
        ? Math.min(depth, solid - 0.02)
        : Math.max(depth, solid + 0.02);
    };

    // Explicit paths on a flat sheet retain the two-dimensional crossing glyph.
    const paths =
      wires.some((w) => w.edge.path) ||
      state.scenery?.some(
        (s) => s.surface !== undefined,
      );
    const spans = paths
      ? crossingSpans(
          wires.map((w) => w.points.map(at)),
        )
      : undefined;
    const crossings =
      spans &&
      new Map(
        wires.map((w, i) => [w, spans[i]!]),
      );
    const originalIndices = new Map(
      state.edges.map((e, i) => [e, i]),
    );
    for (const [
      index,
      { edge, original },
    ] of scene.edges.entries()) {
      const from = lookup.get(edge.source),
        to = lookup.get(edge.target);
      if (!from || !to) continue;
      const wire = routes.get(edge);
      if (!wire) continue;
      const chosenWire = picked.has(original);
      const sharedArrival = attachments
        .get(to.id)
        ?.[wire.targetSide]?.some(
          (s) =>
            s.direction === "source" &&
            s.point.x === wire.target.x &&
            s.point.y === wire.target.y &&
            s.point.z === wire.target.z,
        );
      const originalIndex =
        originalIndices.get(original);
      const tone =
        (original.quiet ||
          quietMarked(state, original)) &&
        state.hoveredEdge !== original &&
        !chosenWire &&
        !chosen.has(from.id) &&
        !chosen.has(to.id) &&
        state.hoveredNode !== from.id &&
        state.hoveredNode !== to.id
          ? " quiet-wire"
          : "";
      // the wire under the pointer, and every wire of the
      // node under it, draws heavier
      const hovered =
        state.hoveredEdge === original ||
        (!state.hoveredEdge &&
          (state.hoveredNode === from.id ||
            state.hoveredNode === to.id));
      const inputs = [
        tone,
        hovered,
        index,
        original,
        state.camera,
        chosenWire,
        sharedArrival,
        paths ? state.nodes : undefined,
        paths ? state.edges : undefined,
        originalIndex,

        frame,
        state.ink,
        cull,
        from.item,
        to.item,
        turned.has(from.id),
        turned.has(to.id),
        registry.edgeLabels?.get(edge.type ?? ""),
        registry.edgeLabels?.has(edge.type ?? "")
          ? state
          : undefined,
      ];
      const old = wireLayers.get(wire);
      if (old && matches(old.inputs, inputs)) {
        for (const layer of old.value)
          layers.push(layer);
        continue;
      }
      const items: Layer[] = [];
      const paintDepth = (
        id: string,
        side: Side,
        depth: number,
      ) =>
        chosenWire && !turned.get(id)?.[side]
          ? Infinity
          : above(id, side, depth);
      const knots = wire.points;
      const poly = polylineSampler(knots);
      const sample = (t: number) => {
        const p = project(state.camera)(poly(t));
        return {
          ...p,
          scale: projectedScale(
            state.camera,
            p.z,
          ),
        };
      };
      const points = knots.map((k) => {
        const p = project(state.camera)(k);
        return {
          ...p,
          scale: projectedScale(
            state.camera,
            p.z,
          ),
        };
      });
      if (
        cull &&
        (points.every((p) => p.x < -64) ||
          points.every(
            (p) => p.x > frame.x + 64,
          ) ||
          points.every((p) => p.y < -64) ||
          points.every((p) => p.y > frame.y + 64))
      )
        continue;
      // A face-on camera shows the whole stroke without depth seams.
      const controls = wire.controls;
      const line =
        !paths &&
        controls &&
        (wire.source.z === wire.target.z ||
          !state.camera.perspective)
          ? curveStroke(
              wire.source,
              controls,
              wire.target,
              edge.source === edge.target
                ? undefined
                : wire.targetSide,
            )
              .map((k, i) => {
                const p = project(state.camera)(
                  k,
                );
                return (
                  (i === 0
                    ? "M"
                    : i === 1
                      ? "C"
                      : i === 4
                        ? "L"
                        : " ") +
                  p.x +
                  " " +
                  p.y
                );
              })
              .join("")
          : paths
            ? ""
            : (!edge.route ||
                  edge.route === "curve") &&
                state.camera.pitch === 0 &&
                state.camera.yaw === 0
              ? smoothStroke(points, [
                  wire.sourceSide,
                  wire.targetSide,
                ])
              : (state.camera.pitch === 0 &&
                state.camera.yaw === 0
                  ? squaredEnd(
                      points,
                      wire.targetSide,
                    )
                  : points
                )
                  .map(
                    (p, i) =>
                      (i ? "L" : "M") +
                      p.x +
                      " " +
                      p.y,
                  )
                  .join("");
      const paint = (
        path: string,
        visible: Html<Change>,
        halo: boolean,
      ) => {
        const attributes = [
          a(
            "data-wire-control",
            originalIndex ?? -1,
          ),
        ];
        // a wire is a hairline; what takes the click is
        // a band around it wide enough for a finger
        const hitWidth =
          edge.interactionWidth ?? 16;
        return el("g", attributes, [
          ...(hitWidth > 0
            ? [
                el(
                  "path",
                  [
                    a("class", "edge-hit"),
                    a("d", path),
                    a("fill", "none"),
                    a("stroke", "#000"),
                    // unseen whatever a stylesheet does
                    // to stroke colours
                    a("stroke-opacity", 0),
                    a("stroke-width", hitWidth),
                    a("pointer-events", "stroke"),
                  ],
                  [],
                ),
              ]
            : []),
          ...(halo
            ? [
                el(
                  "path",
                  [
                    a("d", path),
                    a("fill", "none"),
                    a(
                      "stroke",
                      "var(--paper,white)",
                    ),
                    a(
                      "style",
                      "stroke:var(--paper,white)",
                    ),
                    a("stroke-width", 3),
                    a("pointer-events", "none"),
                  ],
                  [],
                ),
              ]
            : []),
          visible,
        ]);
      };
      const cuts = crossings?.get(wire);
      const split =
        !!edge.path ||
        !!cuts?.some((c) => c.length);
      const runs = split
        ? crossingRuns(points, cuts ?? [], [])
        : points.length >= 2
          ? [
              {
                run: points,
                depth:
                  (points[0]!.z + points[1]!.z) /
                  2,
                halo: false,
              },
            ]
          : [];
      let length = 0;
      for (const { run, depth, halo } of runs) {
        const offset = length;
        length += run.reduce(
          (total, p, i) =>
            i
              ? total +
                Math.hypot(
                  p.x - run[i - 1]!.x,
                  p.y - run[i - 1]!.y,
                )
              : total,
          0,
        );
        const fade = Math.min(
          1,
          Math.max(0, (depth + 300) / 600),
        );
        const color =
          edge.path && !tone && !edge.highlighted
            ? "var(--graphite,#333)"
            : tone
              ? "var(--pencil,gray)"
              : edge.highlighted
                ? "#e36731"
                : `hsl(174 28% ${60 - fade * 38}%)`;
        const path =
          line ||
          run
            .map(
              (p, i) =>
                (i ? "L" : "M") + p.x + " " + p.y,
            )
            .join("");
        const visible = lazy(deferred, () => {
          return el<Change>(
            "path",
            [
              a(
                "class",
                (edge.animated
                  ? "edge animated"
                  : "edge") + tone,
              ),
              a("d", path),
              a(
                "data-edge-index",
                String(originalIndex),
              ),
              a(
                "data-edge",
                JSON.stringify([
                  edge.source,
                  edge.target,
                ]),
              ),
              ...(original.id === undefined
                ? []
                : [
                    a(
                      "data-edge-id",
                      original.id,
                    ),
                  ]),
              a("style", `--arc:${-offset}px`),
              a("fill", "none"),
              a("stroke", color),
              ...(chosenWire
                ? [a("data-chosen", "true")]
                : []),
              // a wire is as thick on screen as a card's
              // outline, however small the board draws
              a(
                "stroke-width",
                run[1]!.scale *
                  (chosenWire
                    ? 3
                    : hovered
                      ? 2.4
                      : 1.25),
              ),
              a(
                "vector-effect",
                "non-scaling-stroke",
              ),
              a("stroke-linecap", "round"),
            ],
            [],
          );
        });
        items.push({
          chosen: chosenWire,
          depth: split
            ? depth
            : paintDepth(
                edge.source,
                wire.sourceSide,
                depth - 0.01,
              ),
          html: lazy(deferred, () =>
            paint(path, visible, halo),
          ),
        });
      }
      const middle = sample(0.5);
      for (const side of [
        "start",
        "end",
      ] as const) {
        const atStart = side === "start";
        const cap = capAt(edge, side);
        if (cap === "none") continue;
        const at = project(state.camera)(
          sharedArrival
            ? wire.target
            : wire.arrow.at,
        );
        const tip = atStart
          ? sample(0)
          : {
              ...at,
              scale: projectedScale(
                state.camera,
                at.z,
              ),
            };
        const sourceRiser =
          wire.points[1]?.z !== wire.source.z &&
          wire.points[1]?.x === wire.source.x &&
          wire.points[1]?.y === wire.source.y;
        // A sampled step can approach a tight port at an
        // angle. Its last painted segment is the tangent.
        const useEndSegment =
          sharedArrival ||
          (!controls &&
            edge.route === "step" &&
            wire.arrow.at === wire.target);
        const near = atStart
          ? !edge.path &&
            (!edge.route ||
              edge.route === "curve") &&
            edge.source !== edge.target &&
            !sourceRiser
            ? project(state.camera)({
                ...move(
                  wire.source,
                  wire.sourceSide,
                  1,
                ),
                z: wire.source.z,
              })
            : (points[1] ?? tip)
          : useEndSegment
            ? !edge.path &&
              (!edge.route ||
                edge.route === "curve") &&
              edge.source !== edge.target &&
              state.camera.pitch === 0 &&
              state.camera.yaw === 0
              ? // a smoothed wire meets its face square
                project(state.camera)({
                  ...move(
                    wire.target,
                    wire.targetSide,
                    1,
                  ),
                  z: wire.target.z,
                })
              : (points
                  .slice(0, -1)
                  .reverse()
                  .find(
                    (p) =>
                      p.x !== tip.x ||
                      p.y !== tip.y,
                  ) ?? tip)
            : project(state.camera)(
                wire.arrow.toward,
              );
        const towardTip =
          atStart || useEndSegment;
        const radians = Math.atan2(
          towardTip
            ? tip.y - near.y
            : near.y - tip.y,
          towardTip
            ? tip.x - near.x
            : near.x - tip.x,
        );
        const angle = (radians * 180) / Math.PI;
        const gap = Math.hypot(
          wire.source.x - wire.target.x,
          wire.source.y - wire.target.y,
          edge.path
            ? wire.source.z - wire.target.z
            : 0,
        );
        const arrowScale =
          tip.scale *
          (edge.source === edge.target
            ? 1
            : Math.min(1, gap / 40));
        const sending = atStart || sharedArrival;
        const node = atStart ? from : to;
        const radius =
          sending || edge.path
            ? socketRadius * node.scale
            : 0;
        const x =
          tip.x - radius * Math.cos(radians);
        const y =
          tip.y - radius * Math.sin(radians);
        items.push({
          chosen: chosenWire,

          arrow: true,
          depth: sending
            ? (solidDepth.get(node.id) ?? tip.z) -
              0.01
            : paintDepth(
                atStart
                  ? edge.source
                  : edge.target,
                atStart
                  ? wire.sourceSide
                  : wire.targetSide,
                tip.z - 0.01,
              ),
          html: lazy(deferred, () =>
            capMark(
              cap,
              side,
              tone,
              `translate(${x} ${y}) rotate(${angle}) scale(${arrowScale})`,
            ),
          ),
        });
      }
      const customEdgeLabel =
        registry.edgeLabels?.get(edge.type ?? "");
      if (customEdgeLabel || edge.label) {
        const spatial =
          state.camera.pitch !== 0 ||
          state.camera.yaw !== 0;
        // the label lies on the floor along its wire,
        // so it tilts with the board; it never reads
        // mirrored or upside down
        const floorFrame = () => {
          const at = project(state.camera),
            w = poly(0.5),
            w0 = poly(0.49),
            w1 = poly(0.51),
            run =
              Math.hypot(
                w1.x - w0.x,
                w1.y - w0.y,
              ) || 1,
            dx = (w1.x - w0.x) / run,
            dy = (w1.y - w0.y) / run,
            o = at(w),
            u = at({
              ...w,
              x: w.x + dx,
              y: w.y + dy,
            }),
            v = at({
              ...w,
              x: w.x - dy,
              y: w.y + dx,
            });
          const ax = u.x - o.x,
            ay = u.y - o.y,
            bx = v.x - o.x,
            by = v.y - o.y;
          const flipA = ax < 0 ? -1 : 1;
          const flipB =
            flipA * (ax * by - ay * bx) < 0
              ? -1
              : 1;
          const fit =
            middle.scale /
            (Math.hypot(ax, ay) || 1);
          return [
            ax * flipA * fit,
            ay * flipA * fit,
            bx * flipB * fit,
            by * flipB * fit,
            0,
            0,
          ];
        };
        const before = sample(0.47),
          after = sample(0.53),
          upright =
            Math.abs(after.y - before.y) >
            Math.abs(after.x - before.x),
          half =
            (labelWidth(edge.label ?? "") / 2 +
              6 +
              6) *
            middle.scale,
          beside = edge.labelAt
            ? project(state.camera)({
                ...edge.labelAt,
                z: 0,
              })
            : upright
              ? {
                  x: middle.x + half,
                  y: middle.y,
                }
              : {
                  x: middle.x,
                  y: middle.y - 17 * middle.scale,
                };
        items.push({
          // a label stands above every line
          depth: Infinity,
          html: lazy(deferred, () =>
            el(
              "g",
              [
                // the label belongs to its wire:
                // pressing it picks the edge
                a(
                  "data-wire-label",
                  String(originalIndex),
                ),
                a(
                  "transform",
                  spatial
                    ? `translate(${middle.x} ${middle.y})` +
                        ` matrix(${floorFrame().join(" ")})`
                    : // the label keeps the cards' scale and
                      // stands beside its line, never on it:
                      // right of a line that runs up or
                      // down, above one that runs across
                      `translate(${beside.x} ${beside.y})` +
                        ` scale(${middle.scale})`,
                ),
              ],
              customEdgeLabel
                ? [customEdgeLabel(edge, state)]
                : [
                    // a paper card centred on the line's
                    // midpoint, drawn over the line so the
                    // label never sits in its stroke
                    el(
                      "rect",
                      [
                        a(
                          "class",
                          "edge-label-card",
                        ),
                        a(
                          "x",
                          -(
                            labelWidth(
                              edge.label ?? "",
                            ) /
                              2 +
                            6
                          ),
                        ),
                        a("y", -11),
                        a(
                          "width",
                          labelWidth(
                            edge.label ?? "",
                          ) + 12,
                        ),
                        a("height", 22),
                        a(
                          "fill",
                          "var(--paper,#fff)",
                        ),
                        a(
                          "pointer-events",
                          "all",
                        ),
                      ],
                      [],
                    ),
                    el(
                      "text",
                      [
                        a("class", "edge-label"),
                        a(
                          "text-anchor",
                          "middle",
                        ),
                        a(
                          "dominant-baseline",
                          "central",
                        ),
                        a(
                          "pointer-events",
                          "none",
                        ),
                      ],
                      [text(edge.label ?? "")],
                    ),
                  ],
            ),
          ),
        });
      }
      const group = items.map((layer, i) =>
        keyedLayer(
          "wire-" + index + "-" + i,
          layer,
        ),
      );
      wireLayers.set(wire, {
        inputs,
        value: group,
      });
      for (const layer of group)
        layers.push(layer);
    }
    layers.push(
      ...scenery.filter(
        (s) => s.layer === "sorted",
      ),
    );
    const sorted = layers.sort(
      (a, b) =>
        a.depth - b.depth ||
        Number(!!a.chosen) - Number(!!b.chosen) ||
        Number(!!a.arrow) - Number(!!b.arrow),
    );
    return el(
      "g",
      [key("depth-layers")],
      [
        ...sorted.map((layer) => layer.html),
        ...frameNames,
      ],
    );
  };
  const selectRegion = (
    inside: (p: Point) => boolean,
  ) => {
    const projectPoint = project(state.camera);
    const edges = scene.edges.flatMap(
      ({ edge, original }) => {
        const wire = routes.get(edge);
        return wire &&
          inside(projectPoint(wire.source)) &&
          inside(projectPoint(wire.target))
          ? [original]
          : [];
      },
    );
    return selectArea(
      projected
        .filter((n) => inside(n.p))
        .map((n) => n.id),
      edges,
    );
  };
  const easeScale =
    (state.orbitEase?.from.scale ??
      state.camera.scale) / state.camera.scale;
  const easeDrawing = (
    children: Html<Change>[],
  ) =>
    state.orbitEase?.to === state.camera
      ? [
          el(
            "g",
            [
              a(
                "style",
                `--fit-scale:${easeScale};--fit-x:${state.orbitEase.from.origin.x - state.camera.origin.x * easeScale}px;--fit-y:${state.orbitEase.from.origin.y - state.camera.origin.y * easeScale}px;animation:flow-fit 200ms ease-out`,
              ),
            ],
            [
              el(
                "style",
                [],
                [
                  text(
                    "@keyframes flow-fit {from {transform:translate(var(--fit-x),var(--fit-y)) scale(var(--fit-scale))} to {transform:none}}",
                  ),
                ],
              ),
              ...children,
            ],
          ),
        ]
      : children;
  return svgViewport<Change>(
    frame.x,
    frame.y,
    [
      a("class", "flow-board"),
      a(
        "data-ground-side",
        groundSide(state.camera),
      ),
      a(
        "style",
        "background-color:#e1ecf2;touch-action:none",
      ),
      a("aria-label", "Diagram editor"),
      a("tabindex", 0),
      onEvent<Change>("flow-hold", (e) =>
        e instanceof CustomEvent &&
        typeof e.detail === "string" &&
        lookup.has(e.detail)
          ? some((s) => ({
              ...selectNodes([e.detail])(s),
              drag: none(),
            }))
          : none(),
      ),
      onEvent<Change>("pointerdown", (e) => {
        if (
          !(e instanceof PointerEvent) ||
          !(
            e.currentTarget instanceof
            SVGSVGElement
          ) ||
          !(e.target instanceof Element) ||
          (!e.isPrimary &&
            e.pointerType !== "touch") ||
          (e.button !== 0 && e.button !== 1)
        )
          return none();
        const svg = e.currentTarget,
          point = local(svg, e);
        if (!isSome(point)) return none();
        if (e.pointerType === "touch")
          e.preventDefault();
        if (
          e.pointerType === "touch" &&
          !e.isPrimary
        ) {
          if (!isSome(state.drag) || state.pinch)
            return none();
          const first = state.drag.content;
          svg.setPointerCapture(e.pointerId);
          const contacts: Pinch = [
            {
              id: first.pointer,
              point: first.last,
            },
            {
              id: e.pointerId,
              point: point.content,
            },
          ];
          return some((s) => ({
            ...s,
            drag: none(),
            source: none(),
            pinch: contacts,
            pinchStart: {
              contacts,
              camera: s.camera,
              ...(s.orbitCenter
                ? { orbitCenter: s.orbitCenter }
                : {}),
            },
          }));
        }
        if (state.ink === "pen") {
          svg.setPointerCapture(e.pointerId);
          return some(
            beginStroke(
              point.content,
              e.pointerId,
            ),
          );
        }
        const end = e.target
          .closest("[data-endpoint]")
          ?.getAttribute("data-endpoint");
        if (
          active &&
          activeRoute &&
          (end === "target" || end === "source")
        ) {
          const fixed =
            end === "source"
              ? "target"
              : "source";
          svg.setPointerCapture(e.pointerId);
          return some((s) => ({
            ...s,
            source: some(active[fixed]),
            drag: some<Drag>({
              mode: "connect",
              node: active[fixed],
              endpoint: { edge: active, end },
              socket: activeRoute[fixed],
              pointer: e.pointerId,
              last: point.content,
            }),
          }));
        }
        const pickedItem = hitTarget(
          e.target,
          point.content,
        );
        if (pickedItem.label?.press)
          return some(pickedItem.label.press);
        const edge = pickedItem.edge;
        if (edge && e.button === 0) {
          const shown = scene.edges.find(
            (pair) => pair.original === edge,
          )?.edge;
          const wire = shown && routes.get(shown);
          if (wire)
            return pressEdge(
              state,
              edge,
              wire,
              point.content,
              e,
              svg,
            );
        }
        if (pickedItem.port) {
          const {
            node: port,
            handle,
            direction,
            point: socket,
          } = pickedItem.port;
          svg.setPointerCapture(e.pointerId);
          return some((s) => {
            const next = connect(
              port,
              handle,
              direction,
            )(s);
            return isSome(next.source)
              ? {
                  ...next,
                  drag: some<Drag>({
                    mode: "connect",
                    socket,
                    node: port,
                    last: point.content,
                    pointer: e.pointerId,
                  }),
                }
              : next;
          });
        }
        const picked = pickedItem.node ?? "";
        const hold =
          picked &&
          e.pointerType === "touch" &&
          !selectedNodes(state).includes(picked);
        if (hold) {
          const cancel = new AbortController();
          const options = {
            signal: cancel.signal,
          };
          const timer = window.setTimeout(() => {
            cancel.abort();
            if (svg.isConnected)
              svg.dispatchEvent(
                new CustomEvent("flow-hold", {
                  detail: picked,
                }),
              );
          }, 450);
          const stop = () => {
            clearTimeout(timer);
            cancel.abort();
          };
          for (const type of [
            "pointerup",
            "pointercancel",
            "pointerdown",
            "lostpointercapture",
          ]) {
            svg.addEventListener(
              type,
              stop,
              options,
            );
          }
          svg.addEventListener(
            "pointermove",
            (move) => {
              if (
                Math.hypot(
                  move.clientX - e.clientX,
                  move.clientY - e.clientY,
                ) > 6
              )
                stop();
            },
            options,
          );
        }
        const node = hold ? "" : picked;
        const group = lookup.get(node);
        if (
          group &&
          e.target.closest("[data-group-handle]")
        ) {
          const hit = pickPlane(
            state.camera,
            point.content,
            "z",
            group.position.z,
          );
          if (!isSome(hit) || group.locked)
            return none();
          svg.setPointerCapture(e.pointerId);
          const size = nodeSize(group);
          return some((s) => ({
            ...s,
            nodes: encloseTrays(s.nodes),
            drag: some<Drag>({
              mode: "frame",
              node,
              last: point.content,
              pointer: e.pointerId,
              frameOffset: {
                x:
                  group.position.x +
                  size.width / 2 -
                  hit.content.x,
                y:
                  group.position.y +
                  size.height / 2 -
                  hit.content.y,
              },
            }),
          }));
        }
        if (node && e.shiftKey) {
          const ids = selectedNodes(state);
          return some(
            selectNodes(
              ids.includes(node)
                ? ids.filter((id) => id !== node)
                : [...ids, node],
              true,
            ),
          );
        }
        svg.setPointerCapture(e.pointerId);
        if (e.pointerType !== "touch")
          svg.focus({ preventScroll: true });
        return some((s) => ({
          ...(node &&
          !selectedNodes(s).includes(node)
            ? selectNodes([node])(s)
            : s),
          ...(node
            ? { nodes: encloseTrays(s.nodes) }
            : {}),
          source: none(),
          drag: some<Drag>({
            pointer: e.pointerId,
            last: point.content,
            first: point.content,
            pressed: point.content,
            ...(node
              ? {
                  originalFrames: new Map(
                    framed
                      .filter((n) => n.group)
                      .map((n) => [n.id, n]),
                  ),
                }
              : {}),
            ...(!node && s.lasso
              ? { outline: [point.content] }
              : {}),
            node,
            mode: node
              ? "node"
              : s.lasso
                ? "lasso"
                : e.shiftKey
                  ? "box"
                  : e.button === 0 &&
                      e.pointerType !== "touch" &&
                      (e.metaKey || e.ctrlKey)
                    ? "orbit"
                    : "pan",
          }),
        }));
      }),
      onEvent<Change>("pointerleave", (e) => {
        if (
          !(
            e.currentTarget instanceof
            SVGSVGElement
          )
        )
          return none();
        const old = hoverLabels.get(
          e.currentTarget,
        );
        hoverLabels.delete(e.currentTarget);
        if (
          !old &&
          !state.hoveredNode &&
          !state.hoveredEdge
        )
          return none();
        return some((s) => ({
          ...(old?.leave?.(s) ?? s),
          hoveredNode: undefined,
          hoveredEdge: undefined,
        }));
      }),
      onEvent<Change>("pointermove", (e) => {
        if (
          !(e instanceof PointerEvent) ||
          !(
            e.currentTarget instanceof
            SVGSVGElement
          )
        )
          return none();
        const point = local(e.currentTarget, e);
        if (!isSome(state.drag) && !state.pinch) {
          if (!isSome(point)) return none();
          const target =
            e.target instanceof Element
              ? e.target
              : undefined;
          const hit = hitTarget(
            target ?? null,
            point.content,
          );
          const node = hit.node ?? hit.port?.node;
          const svg = e.currentTarget,
            previous = hoverLabels.get(svg),
            changed = hit?.id !== previous?.id;
          if (
            !changed &&
            node === state.hoveredNode &&
            hit.edge === state.hoveredEdge
          )
            return none();
          if (hit?.id)
            hoverLabels.set(svg, {
              id: hit.id,
              leave: hit.label?.leave,
            });
          else hoverLabels.delete(svg);
          return some((s) => {
            const left =
              changed && previous?.leave
                ? previous.leave(s)
                : s;
            const next =
              changed && hit?.label?.enter
                ? hit.label.enter(left)
                : left;
            return {
              ...next,
              hoveredNode: node,
              hoveredEdge: hit.edge,
            };
          });
        }
        if (state.pinch && isSome(point)) {
          const [a, b] = state.pinch;
          if (
            e.pointerId !== a.id &&
            e.pointerId !== b.id
          )
            return none();
          const next: Pinch =
            e.pointerId === a.id
              ? [
                  { ...a, point: point.content },
                  b,
                ]
              : [
                  a,
                  { ...b, point: point.content },
                ];
          return some((s) => {
            const start = s.pinchStart;
            if (!start) return s;
            const a = midpoint(start.contacts),
              b = midpoint(next),
              span = distance(start.contacts),
              nextSpan = distance(next);
            const { orbitCenter, ...rest } = s;
            const rotated = orbitByDrag(
              b.x - a.x,
              b.y - a.y,
              drawing,
            )({
              ...rest,
              camera: start.camera,
              ...(start.orbitCenter
                ? {
                    orbitCenter:
                      start.orbitCenter,
                  }
                : {}),
            });
            return {
              ...rotated,
              manualZoom:
                rotated.manualZoom ||
                Math.abs(span - nextSpan) > 0.1,
              camera: zoomAt(
                a,
                span && nextSpan
                  ? nextSpan / span
                  : 1,
              )(rotated.camera),
              pinch: next,
            };
          });
        }
        return isSome(point)
          ? some(
              movePointer(
                point.content,
                e.pointerId,
                drawing,
              ),
            )
          : none();
      }),
      ...[
        "pointerup",
        "pointercancel",
        "lostpointercapture",
      ].map((name) =>
        onEvent<Change>(name, (e) => {
          if (
            e instanceof PointerEvent &&
            state.pinch
          ) {
            const contacts = state.pinch;
            if (
              !contacts.some(
                (p) => p.id === e.pointerId,
              )
            )
              return none();
            const remaining =
              contacts[0].id === e.pointerId
                ? contacts[1]
                : contacts[0];
            return some((s) => {
              const {
                pinch,
                pinchStart,
                ...rest
              } = s;
              return {
                ...settleOrbit(rest, drawing),
                drag:
                  name === "pointercancel"
                    ? none()
                    : some<Drag>({
                        mode: "pan",
                        last: remaining.point,
                        node: "",
                        pointer: remaining.id,
                      }),
              };
            });
          }
          if (
            !(e instanceof PointerEvent) ||
            !(
              e.currentTarget instanceof
              SVGSVGElement
            ) ||
            !isSome(state.drag) ||
            state.drag.content.pointer !==
              e.pointerId
          )
            return none();
          const svg = e.currentTarget;
          const hit =
            svg.ownerDocument.elementFromPoint(
              e.clientX,
              e.clientY,
            );
          const release = local(svg, e);
          const socket =
            isSome(release) && svg.contains(hit)
              ? hitTarget(hit, release.content)
                  .port
              : undefined;
          const target = socket?.node;
          return some((s) => {
            if (
              isSome(s.drag) &&
              s.drag.content.mode === "lasso"
            ) {
              const outline =
                s.drag.content.outline ?? [];
              return name === "pointerup"
                ? selectRegion((p) =>
                    insideLasso(p, outline),
                  )({ ...s, drag: none() })
                : { ...s, drag: none() };
            }
            if (
              isSome(s.drag) &&
              s.drag.content.mode === "box"
            ) {
              const box = s.drag.content,
                first = box.first ?? box.last,
                last = box.last;
              return name === "pointerup"
                ? selectRegion(
                    (p) =>
                      p.x >=
                        Math.min(
                          first.x,
                          last.x,
                        ) &&
                      p.x <=
                        Math.max(
                          first.x,
                          last.x,
                        ) &&
                      p.y >=
                        Math.min(
                          first.y,
                          last.y,
                        ) &&
                      p.y <=
                        Math.max(first.y, last.y),
                  )({ ...s, drag: none() })
                : { ...s, drag: none() };
            }
            const released = releasePointer(
              s,
              drawing,
            );
            if (
              name === "pointerup" &&
              isSome(s.drag)
            ) {
              const d = s.drag.content;
              if (
                d.pressed &&
                Math.hypot(
                  d.last.x - d.pressed.x,
                  d.last.y - d.pressed.y,
                ) < 4
              ) {
                if (d.mode === "node")
                  return selectNodes([d.node])(
                    released,
                  );
                if (
                  d.mode === "pan" ||
                  d.mode === "orbit"
                )
                  return selectNodes([])(
                    released.mark
                      ? {
                          ...released,
                          markCleared: true,
                        }
                      : released,
                  );
              }
            }
            if (
              !isSome(s.drag) ||
              s.drag.content.mode !== "connect"
            )
              return released;
            if (name !== "pointerup")
              return {
                ...released,
                source: none(),
              };
            if (s.drag.content.endpoint) {
              const { edge, end } =
                s.drag.content.endpoint;
              return target
                ? replaceEndpoint(
                    edge,
                    end,
                    target,
                    socket?.handle,
                  )(released)
                : { ...released, source: none() };
            }
            return target &&
              target !== s.drag.content.node
              ? connect(
                  target,
                  socket?.handle,
                  socket?.direction,
                )(released)
              : released;
          });
        }),
      ),
      onEvent<Change>("wheel", (e) => {
        if (
          !(e instanceof WheelEvent) ||
          !(
            e.currentTarget instanceof
            SVGSVGElement
          )
        )
          return none();
        // Like an embedded map: a plain wheel scrolls the
        // page; Ctrl/⌘ (and a trackpad pinch, which the
        // browser reports with Ctrl) zooms the board.
        if (!e.ctrlKey && !e.metaKey) {
          const at = e.timeStamp;
          return some((s) =>
            s.scrollHint !== undefined &&
            at - s.scrollHint < 1600
              ? s
              : { ...s, scrollHint: at },
          );
        }
        e.preventDefault();
        const p = local(e.currentTarget, e);
        return isSome(p)
          ? some(wheelZoom(p.content, e.deltaY))
          : none();
      }),
      onEvent<Change>("dblclick", (e) => {
        if (
          !(e instanceof MouseEvent) ||
          !(e.target instanceof Element) ||
          !(
            e.currentTarget instanceof
            SVGSVGElement
          )
        )
          return none();
        const point = local(e.currentTarget, e);
        if (!isSome(point)) return none();
        const item = hitTarget(
          e.target,
          point.content,
        );
        if (item.edge)
          return some(disconnect(item.edge));
        const id = item.node;
        const node = id && lookup.get(id);
        if (!node || node.locked) return none();
        const label = window.prompt(
          "表示名",
          node.label,
        );
        return label === null
          ? none()
          : some(renameLabel(node.id, label));
      }),
      onEvent<Change>("keydown", (e) => {
        if (
          !(e instanceof KeyboardEvent) ||
          !(e.target instanceof Element)
        )
          return none();
        const custom = e.target.closest(
          "input,textarea,select,[contenteditable=true]",
        );
        if (custom) return none();
        const id = e.target
          .closest("[data-node]")
          ?.getAttribute("data-node");
        const port = e.target
          .closest("[data-port]")
          ?.getAttribute("data-port");
        let command: Change;
        if (e.key === "Enter" || e.key === " ") {
          if (port)
            command = connect(
              port,
              e.target.getAttribute(
                "data-handle",
              ) ?? undefined,
              e.target.getAttribute(
                "data-direction",
              ) === "target"
                ? "target"
                : "source",
            );
          else if (id)
            command = selectNodes(
              e.shiftKey
                ? [...selectedNodes(state), id]
                : [id],
            );
          else return none();
        } else if (
          (e.ctrlKey || e.metaKey) &&
          e.key.toLowerCase() === "a"
        )
          command = selectNodes(
            scene.nodes.map((n) => n.id),
          );
        else if (e.ctrlKey || e.metaKey)
          return none();
        else if (e.key === "Escape")
          command = (s) =>
            selectNodes([])({
              ...s,
              source: none(),
              drag: none(),
            });
        else if (
          e.key === "Insert" &&
          state.activeEdge
        )
          command = insertOnEdge;
        else if (e.key === "Home")
          command = fitFlow;
        else if (
          e.key === "+" ||
          e.key === "=" ||
          e.key === "-"
        )
          command = zoom(
            e.key === "-" ? 0.8 : 1.25,
          );
        else if (
          e.key === "Delete" ||
          e.key === "Backspace"
        )
          command = deleteSelected;
        else if (
          [
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown",
          ].includes(e.key)
        ) {
          const unit = e.shiftKey ? 10 : 1,
            dx =
              e.key === "ArrowLeft"
                ? -unit
                : e.key === "ArrowRight"
                  ? unit
                  : 0,
            dy =
              e.key === "ArrowUp"
                ? -unit
                : e.key === "ArrowDown"
                  ? unit
                  : 0;
          command = (s) => {
            const ids =
              id && !selectedNodes(s).includes(id)
                ? [id]
                : selectedNodes(s);
            if (!ids.length)
              return {
                ...s,
                camera: pan(
                  -dx * 8,
                  -dy * 8,
                )(s.camera),
              };
            const anchor = s.nodes.find(
                (n) => n.id === ids[0],
              ),
              depth = anchor
                ? project(s.camera)(
                    anchor.position,
                  ).z
                : 0;
            const delta = e.altKey
              ? { x: 0, y: 0, z: -dy }
              : worldDelta(
                  s.camera,
                  { x: dx, y: dy },
                  depth,
                );
            return {
              ...selectNodes(ids)(s),
              ...moveConstrainedSelection(
                s,
                ids.filter(
                  (key) =>
                    !s.nodes.find(
                      (n) => n.id === key,
                    )?.locked,
                ),
                delta,
              ),
            };
          };
        } else return none();
        e.preventDefault();
        return some(command);
      }),
    ],
    easeDrawing([
      ...(engine && state.showWorldGrid === false
        ? []
        : engine
          ? [
              gridLayer(
                state.camera,
                [state.frame],
                () => worldGrid(state),
              ),
              groundAnchors(
                state.camera,
                scene.nodes.filter(
                  (n) =>
                    !state.focus ||
                    state.focus.has(n.id),
                ),
              ),
            ]
          : state.scenery
            ? scenery
                .filter(
                  (s) => s.layer === "behind",
                )
                .sort((a, b) => a.depth - b.depth)
                .map((s) => s.html)
            : [
                surfaceLayer(
                  state.camera,
                  [state.frame],
                  () => groundSurface(state),
                ),
                ...drawNodes
                  .filter(
                    (n) =>
                      !(
                        n.group && !n.collapsed
                      ) &&
                      !parents.get(n.parent ?? "")
                        ?.group,
                  )
                  .map((n) =>
                    footprintLayer(
                      n.item,
                      [state.camera],
                      () =>
                        footprint(
                          state.camera,
                          n.item,
                        ),
                    ),
                  ),
                gridLayer(
                  state.camera,
                  [state.frame],
                  () => worldGrid(state),
                ),
                depthStems(
                  state.camera,
                  drawNodes,
                  parents,
                ),
              ]),
      // Keep the preview in its own SVG layer across pointer updates.
      isSome(state.drag) &&
      state.drag.content.mode === "connect"
        ? el(
            "g",
            [key("connection-preview")],
            (() => {
              const drag = state.drag.content,
                start = lookup.get(drag.node);
              const socket = drag.socket
                ? project(state.camera)(
                    drag.socket,
                  )
                : start &&
                  projectSocket(
                    start,
                    state.camera,
                    "source",
                    0,
                  );
              return socket
                ? [
                    el(
                      "line",
                      [
                        a("x1", socket.x),
                        a("y1", socket.y),
                        a("x2", drag.last.x),
                        a("y2", drag.last.y),
                        a("stroke", "#167b70"),
                        a(
                          "stroke-dasharray",
                          "4 4",
                        ),
                        a(
                          "pointer-events",
                          "none",
                        ),
                      ],
                      [],
                    ),
                  ]
                : [];
            })(),
          )
        : lazy(emptyPreview, undefined),
      engine?.html ?? paintFlatSheet(),
      ...drawNodes
        .filter(
          (n) =>
            chosen.has(n.id) ||
            isSome(state.source),
        )
        .map((n) =>
          el(
            "g",
            [
              a(
                "transform",
                `translate(${n.p.x} ${n.p.y}) scale(${n.scale})`,
              ),
            ],
            sockets(n, () => true, true),
          ),
        ),
      ...drawNodes
        .filter(
          (n) =>
            !n.locked &&
            (chosen.has(n.id) ||
              (n.group && !n.collapsed)),
        )
        .map((n) => {
          const size = nodeSize(n);
          const corner = at({
            ...n.position,
            x: n.position.x + size.width / 2,
            y: n.position.y + size.height / 2,
          });
          return el(
            "rect",
            [
              a("data-group-handle", n.id),
              // shown while its card is chosen or
              // pointed at; otherwise it waits unseen
              ...(chosen.has(n.id) ||
              state.hoveredNode === n.id
                ? [a("data-shown", "")]
                : []),
              a("data-id", "handle:node:" + n.id),
              a("x", corner.x - 3),
              a("y", corner.y - 3),
              a("width", 6),
              a("height", 6),
              a("fill", "white"),
              a("stroke", "currentColor"),
            ],
            [],
          );
        }),
      ...(activeRoute && !isSome(state.source)
        ? (
            [
              "source",
              "target",
            ] satisfies Port["direction"][]
          ).map((end) => {
            const p = at(activeRoute[end]);
            return el(
              "circle",
              [
                a("data-endpoint", end),
                a("cx", p.x),
                a("cy", p.y),
                a("r", 4),
                a("stroke", "currentColor"),
                a("fill", "white"),
              ],
              [],
            );
          })
        : []),
      ...scenery
        .filter((s) => s.layer === "front")
        .map((s) => s.html),
      ...(active &&
      scene.edges.some(
        (e) => e.original === active,
      )
        ? (active.waypoints ?? []).map(
            (point, index) => {
              return waypointLayer(
                point,
                [active, index, state.camera],
                () => {
                  const p = project(state.camera)(
                    point,
                  );
                  return el(
                    "rect",
                    [
                      a("data-waypoint", index),
                      a("x", p.x - 4),
                      a("y", p.y - 4),
                      a("width", 8),
                      a("height", 8),
                      a(
                        "fill",
                        "var(--paper,#fff)",
                      ),
                      a("stroke", "#d95f34"),
                      onEvent<Change>(
                        "pointerdown",
                        (e) => {
                          if (
                            !(
                              e instanceof
                              PointerEvent
                            ) ||
                            !(
                              e.currentTarget instanceof
                              SVGElement
                            ) ||
                            !e.currentTarget
                              .ownerSVGElement
                          )
                            return none();
                          const svg =
                              e.currentTarget
                                .ownerSVGElement,
                            here = local(svg, e);
                          if (!isSome(here))
                            return none();
                          e.stopPropagation();
                          svg.setPointerCapture(
                            e.pointerId,
                          );
                          return some((s) => ({
                            ...s,
                            drag: some<Drag>({
                              pointer:
                                e.pointerId,
                              last: here.content,
                              mode: "waypoint",
                              node: "",
                              waypoint: index,
                            }),
                          }));
                        },
                      ),
                      onEvent<Change>(
                        "dblclick",
                        (e) => {
                          e.stopPropagation();
                          const next = {
                            ...active,
                            waypoints: (
                              active.waypoints ??
                              []
                            ).filter(
                              (_, i) =>
                                i !== index,
                            ),
                          };
                          return some((s) => ({
                            ...s,
                            chosenEdges:
                              selectedEdges(
                                s,
                              ).map((e) =>
                                e === active
                                  ? next
                                  : e,
                              ),
                            activeEdge: next,
                            edges: s.edges.map(
                              (v) =>
                                v === active
                                  ? next
                                  : v,
                            ),
                          }));
                        },
                      ),
                    ],
                    [],
                  );
                },
              );
            },
          )
        : []),
      ...annotationView({
        ...state,
        nodes: scene.nodes,
      }),
      ...(isSome(state.drag) &&
      state.drag.content.mode === "lasso"
        ? [
            el(
              "polygon",
              [
                a("class", "marquee"),
                a("pointer-events", "none"),
                a(
                  "points",
                  (
                    state.drag.content.outline ??
                    []
                  )
                    .map((p) => p.x + "," + p.y)
                    .join(" "),
                ),
                a("fill", "#167b7025"),
                a("stroke", "#167b70"),
              ],
              [],
            ),
          ]
        : []),
      ...spatialGuides({
        ...state,
        nodes: scene.nodes,
      }),
      ...(isSome(state.drag) &&
      state.drag.content.mode === "box"
        ? (() => {
            const d = state.drag.content,
              p = d.first ?? d.last;
            return [
              el(
                "rect",
                [
                  a("class", "marquee"),
                  a("pointer-events", "none"),
                  a("x", Math.min(p.x, d.last.x)),
                  a("y", Math.min(p.y, d.last.y)),
                  a(
                    "width",
                    Math.abs(p.x - d.last.x),
                  ),
                  a(
                    "height",
                    Math.abs(p.y - d.last.y),
                  ),
                  a("stroke", "#167b70"),
                  a("fill", "#167b7020"),
                ],
                [],
              ),
            ];
          })()
        : []),
      ...(state.scrollHint === undefined
        ? []
        : [scrollHint(state.scrollHint, frame)]),
    ]),
  );
};

const pressEdge = (
  state: Flow,
  original: Edge,
  wire: Wire,
  q: Point,
  e: PointerEvent,
  svg: SVGSVGElement,
): Option<Change> => {
  if (e.altKey) {
    const points = (
      wire.edge.path ?? wire.points
    ).map(project(state.camera));
    let nearest = 1,
      best = Infinity,
      fraction = 0;
    for (let k = 1; k < points.length; k++) {
      const a = points[k - 1],
        b = points[k];
      if (!a || !b) continue;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        t = Math.max(
          0,
          Math.min(
            1,
            ((q.x - a.x) * dx +
              (q.y - a.y) * dy) /
              (dx * dx + dy * dy || 1),
          ),
        );
      const dist = Math.hypot(
        q.x - a.x - t * dx,
        q.y - a.y - t * dy,
      );
      if (dist < best) {
        nearest = k;
        fraction = t;
        best = dist;
      }
    }
    const a = points[nearest - 1],
      b = points[nearest],
      z =
        a && b
          ? a.z + fraction * (b.z - a.z)
          : project(state.camera)(wire.source).z,
      p = unproject(state.camera, q, z),
      prev =
        original.path?.slice(1, -1) ??
        original.waypoints ??
        [],
      at = Math.min(
        prev.length,
        Math.max(
          0,
          nearest - (original.path ? 1 : 2),
        ),
      );
    const { path, ...editable } = original;
    const next = {
      ...editable,
      waypoints: [
        ...prev.slice(0, at),
        p,
        ...prev.slice(at),
      ],
    };
    return some((s) => ({
      ...s,
      chosenEdges: [
        ...selectedEdges(s).filter(
          (e) => e !== original,
        ),
        next,
      ],
      activeEdge: next,
      edges: s.edges.map((v) =>
        v === original ? next : v,
      ),
    }));
  }
  if (e.pointerType === "touch") {
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    return some((s) => ({
      ...selectNodes([])(s),
      chosenEdges: [original],
      activeEdge: original,
      source: none(),
      drag: some<Drag>({
        pointer: e.pointerId,
        mode: "pan",
        node: "",
        last: q,
      }),
    }));
  }
  return some((s) => {
    const prev = selectedEdges(s);
    const next = e.shiftKey
      ? prev.includes(original)
        ? prev.filter((v) => v !== original)
        : [...prev, original]
      : [original];
    return chooseEdges(next)(
      e.shiftKey ? s : selectNodes([])(s),
    );
  });
};

export const flowView = drawFlow;
