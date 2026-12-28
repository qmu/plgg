import type { Point3 } from "plgg-board";
import type {
  Change,
  Edge,
  Flow,
  FlowNode,
  Graph,
} from "plgg-flow/model";
import {
  fitFlow,
  frameOf,
} from "plgg-flow/model";
import {
  labelLines,
  labelWidth,
  lineHeight,
  nodeSize,
} from "plgg-flow/nodeSize";
import { arrange } from "plgg-flow/compound";

/** Room kept between the drawing and the frame. */
const edge = 18;
/** Words are still read at this scale; a drawing that
 * would shrink further is placed again instead. */
const readable = 0.8;
/** A card is not made narrower than this to stand
 * beside another: it takes a line of its own. */
const cardFloor = 200;
const between = 16;
/** Distance between parallel wires, and the straight
 * run a wire keeps where it leaves or meets a card. */
const track = 8;
const leave = 14;
const arrive = 24;

type Line = readonly FlowNode[];
type Side = "left" | "right";

const sum = (ns: readonly number[]) =>
  ns.reduce((a, b) => a + b, 0);

const wrapLine = (
  line: string,
  width: number,
): readonly string[] => {
  // a word stays whole unless it alone is too long;
  // full-width text breaks between any two letters
  const pieces =
    line.match(
      /[\u0021-\u024f]+\s*|\s+|[^\u0021-\u024f\s][\u3001\u3002\uff0c\uff0e\u300d\uff09\u30fc]*/gu,
    ) ?? [];
  const lines: string[] = [];
  let run = "";
  const add = (piece: string) => {
    if (
      run !== "" &&
      labelWidth((run + piece).trimEnd()) > width
    ) {
      lines.push(run.trimEnd());
      run = "";
    }
    run += piece;
  };
  for (const piece of pieces)
    if (labelWidth(piece.trimEnd()) > width)
      Array.from(piece).forEach(add);
    else add(piece);
  return run.trimEnd() === "" && lines.length
    ? lines
    : [...lines, run.trimEnd()];
};

/** The card at most `width` wide: its label broken to
 * fit, and as much taller as the added lines need. */
const narrowed = (
  node: FlowNode,
  width: number,
): FlowNode => {
  const size = nodeSize(node);
  if (size.width <= width) return node;
  if (node.bare) return { ...node, width };
  const room = Math.max(1, width - 24),
    written = labelLines(node.label),
    lines = written.flatMap((l) =>
      wrapLine(l, room),
    ),
    // a drawn label may already wrap in its card
    before = sum(
      written.map((l) =>
        Math.max(
          1,
          Math.ceil(
            labelWidth(l) /
              Math.max(1, size.width - 24),
          ),
        ),
      ),
    );
  return {
    ...node,
    label: lines.join("\n"),
    width,
    height:
      size.height +
      Math.max(0, lines.length - before) *
        lineHeight,
  };
};

/** Nodes standing side by side across the way the
 * wires run, in the order the wires meet them. */
const ranks = (graph: Graph): readonly Line[] => {
  const at = new Map(
    graph.nodes.map((n) => [n.id, n.position]),
  );
  const run = (axis: "x" | "y") =>
    sum(
      graph.edges.map((e) =>
        Math.abs(
          (at.get(e.source)?.[axis] ?? 0) -
            (at.get(e.target)?.[axis] ?? 0),
        ),
      ),
    );
  const sideways = run("x") > run("y");
  const main = (n: FlowNode) =>
      sideways ? n.position.x : n.position.y,
    cross = (n: FlowNode) =>
      sideways ? n.position.y : n.position.x,
    half = (n: FlowNode) =>
      (sideways
        ? nodeSize(n).width
        : nodeSize(n).height) / 2;
  const rows: {
    end: number;
    nodes: FlowNode[];
  }[] = [];
  for (const n of [...graph.nodes].sort(
    (a, b) =>
      main(a) - half(a) - (main(b) - half(b)) ||
      cross(a) - cross(b),
  )) {
    const last = rows[rows.length - 1];
    if (last && main(n) - half(n) < last.end) {
      last.nodes.push(n);
      last.end = Math.max(
        last.end,
        main(n) + half(n),
      );
    } else
      rows.push({
        end: main(n) + half(n),
        nodes: [n],
      });
  }
  return rows.map((r) =>
    r.nodes.sort((a, b) => cross(a) - cross(b)),
  );
};

/** One rank broken into lines no wider than `room`. */
const breakRank = (
  rank: Line,
  room: number,
): readonly Line[] => {
  const least = (n: FlowNode) =>
    Math.min(nodeSize(n).width, cardFloor, room);
  const lines: FlowNode[][] = [];
  let used = Infinity;
  for (const n of rank) {
    const last = lines[lines.length - 1];
    if (
      last &&
      used + between + least(n) <= room
    ) {
      last.push(n);
      used += between + least(n);
    } else {
      lines.push([n]);
      used = least(n);
    }
  }
  return lines.map((line) => {
    const free =
        room - between * (line.length - 1),
      wish = sum(
        line.map((n) => nodeSize(n).width),
      ),
      floor = sum(line.map(least));
    // what is left over the least widths is shared
    // by the cards that wanted more
    const share =
      wish <= free
        ? 1
        : Math.max(0, free - floor) /
          Math.max(1, wish - floor);
    return line.map((n) =>
      narrowed(
        n,
        least(n) +
          (nodeSize(n).width - least(n)) * share,
      ),
    );
  });
};

type Way = Readonly<{
  from: number;
  to: number;
  /** The gutter it passes other lines in, if any. */
  side?: Side;
  /** Wires of one key share their run. */
  key: string;
}>;

const waysOf = (
  edges: readonly Edge[],
  lines: readonly Line[],
): ReadonlyMap<Edge, Way> => {
  const on = new Map(
    lines.flatMap((line, i) =>
      line.map((n): [string, number] => [
        n.id,
        i,
      ]),
    ),
  );
  const count = (
    end: "source" | "target",
    id: string,
  ) => edges.filter((e) => e[end] === id).length;
  return new Map(
    edges.flatMap((e): [Edge, Way][] => {
      const from = on.get(e.source),
        to = on.get(e.target);
      if (from === undefined || to === undefined)
        return [];
      const forks = count("source", e.source) > 1,
        key = forks
          ? "s" + e.source
          : "t" + e.target;
      const way: Way =
        to === from + 1
          ? { from, to, key }
          : {
              from,
              to,
              key,
              // out along one side, back in along the other
              side:
                forks && to > from
                  ? "left"
                  : "right",
            };
      return [[e, way]];
    }),
  );
};

/** The gutter track of every key: runs which pass the
 * same line never share one. */
const lanesOf = (
  ways: Iterable<Way>,
  side: Side,
): ReadonlyMap<string, number> => {
  const spans = new Map<
    string,
    { from: number; to: number }
  >();
  for (const w of ways) {
    if (w.side !== side) continue;
    const old = spans.get(w.key),
      // from the gap under the source to the one
      // above the target
      a = Math.min(w.from, w.to - 1),
      b = Math.max(w.from, w.to - 1);
    spans.set(w.key, {
      from: Math.min(old?.from ?? a, a),
      to: Math.max(old?.to ?? b, b),
    });
  }
  const taken: { from: number; to: number }[][] =
    [];
  const lanes = new Map<string, number>();
  for (const [key, span] of [
    ...spans.entries(),
  ].sort(
    ([, a], [, b]) =>
      a.to - a.from - (b.to - b.from),
  )) {
    const free = taken.findIndex((spans) =>
      spans.every(
        (s) =>
          s.to < span.from || s.from > span.to,
      ),
    );
    const lane = free < 0 ? taken.length : free;
    taken[lane] = [...(taken[lane] ?? []), span];
    lanes.set(key, lane);
  }
  return lanes;
};

const laneCount = (
  lanes: ReadonlyMap<string, number>,
) => Math.max(0, ...lanes.values()) + 1;
const gutter = (
  lanes: ReadonlyMap<string, number>,
) =>
  lanes.size ? 4 + track * laneCount(lanes) : 0;

/** A label's card, as the board draws it, and the room
 * around it. */
const captionHeight = 28;
const captionWidth = (label: string) =>
  labelWidth(label) + 12;

type Caption = Readonly<{
  on: "source" | "target" | "run";
  x: number;
  /** Labels which would meet stand in separate rows. */
  row: number;
}>;

const captionsOf = (
  ways: ReadonlyMap<Edge, Way>,
  lines: readonly Line[],
  across: ReadonlyMap<string, number>,
  width: number,
): ReadonlyMap<Edge, Caption> => {
  const edges = [...ways.keys()];
  const rows = new Map<
    string,
    { left: number; right: number }[][]
  >();
  const captions = new Map<Edge, Caption>();
  for (const [e, w] of ways) {
    if (!e.label) continue;
    const alone = (end: "source" | "target") =>
      edges.filter((o) => o[end] === e[end])
        .length === 1;
    const on = alone("target")
      ? "target"
      : alone("source")
        ? "source"
        : "run";
    const half = captionWidth(e.label) / 2,
      s = across.get(e.source) ?? 0,
      t = across.get(e.target) ?? 0;
    // beside the next card's own wire, and in the sheet
    const stem = on === "source" ? s : t;
    const others = (
      lines[on === "source" ? w.from : w.to] ?? []
    )
      .map((n) => across.get(n.id) ?? 0)
      .filter((x) => x !== stem);
    const within = (
      x: number,
      low: number,
      high: number,
    ) =>
      high - low < 2 * half
        ? x
        : Math.min(
            high - half,
            Math.max(low + half, x),
          );
    const x =
      on === "run"
        ? within(
            w.side
              ? (t +
                  (w.side === "left"
                    ? 0
                    : width)) /
                  2
              : (s + t) / 2,
            0,
            width,
          )
        : within(
            within(
              stem,
              Math.max(
                0,
                ...others
                  .filter((o) => o < stem)
                  .map((o) => o + 6),
              ),
              Math.min(
                width,
                ...others
                  .filter((o) => o > stem)
                  .map((o) => o - 6),
              ),
            ),
            0,
            width,
          );
    if (on === "run") {
      captions.set(e, { on, x, row: 0 });
      continue;
    }
    const place =
        on +
        (on === "source" ? w.from : w.to - 1),
      taken = rows.get(place) ?? [],
      span = {
        left: x - half - 4,
        right: x + half + 4,
      },
      free = taken.findIndex((row) =>
        row.every(
          (o) =>
            o.right <= span.left ||
            o.left >= span.right,
        ),
      ),
      row = free < 0 ? taken.length : free;
    taken[row] = [...(taken[row] ?? []), span];
    rows.set(place, taken);
    captions.set(e, { on, x, row });
  }
  return captions;
};

/**
 * The flat graph placed again in a column: ranks run
 * downward, a rank too wide for the column breaks into
 * several lines, and a wire that passes a line runs in the
 * gutter beside it, never behind its cards.
 */
const column = (
  graph: Graph,
  room: number,
): Graph => {
  const rows = ranks(graph);
  const place = (left: number, right: number) => {
    const lines = rows.flatMap((r) =>
      breakRank(
        r,
        Math.max(1, room - left - right),
      ),
    );
    const ways = waysOf(graph.edges, lines),
      lefts = lanesOf(ways.values(), "left"),
      rights = lanesOf(ways.values(), "right");
    return { lines, ways, lefts, rights };
  };
  // gutters narrow the cards, which may break more
  // lines and need wider gutters: only ever grown
  let left = 0,
    right = 0,
    plan = place(left, right);
  for (let i = 0; i < 8; i++) {
    const l = Math.max(left, gutter(plan.lefts)),
      r = Math.max(right, gutter(plan.rights));
    if (l === left && r === right) break;
    left = l;
    right = r;
    plan = place(left, right);
  }
  const { lines, ways, lefts, rights } = plan;
  // the gutters stand close to the widest line
  const width =
    left +
    right +
    Math.max(
      0,
      ...lines.map(
        (line) =>
          sum(
            line.map((n) => nodeSize(n).width),
          ) +
          between * (line.length - 1),
      ),
    );

  const middle = (left + width - right) / 2;
  const across = new Map<string, number>();
  for (const line of lines) {
    const sizes = line.map(
      (n) => nodeSize(n).width,
    );
    let x =
      middle -
      (sum(sizes) + between * (line.length - 1)) /
        2;
    line.forEach((n, j) => {
      const size = sizes[j] ?? 0;
      across.set(n.id, x + size / 2);
      x += size + between;
    });
  }
  // a label stands where its wire runs alone: under a
  // source with one way out, over a target with one way
  // in, or else on the wire's own run across the gap
  const captions = captionsOf(
    ways,
    lines,
    across,
    width,
  );

  // what each gap holds, top to bottom: labels under
  // their sources, wires leaving for a gutter, those
  // passing straight on, those coming in from a gutter,
  // labels over their targets
  const bands = new Map<
    number,
    Map<string, number>[]
  >();
  const hold = (
    gap: number,
    band: number,
    key: string,
    high: number,
  ) => {
    const gaps =
      bands.get(gap) ??
      Array.from(
        { length: 5 },
        () => new Map<string, number>(),
      );
    bands.set(gap, gaps);
    gaps[band]?.set(
      key,
      Math.max(gaps[band]?.get(key) ?? 0, high),
    );
  };
  for (const [e, w] of ways) {
    const caption = captions.get(e),
      high =
        caption?.on === "run"
          ? captionHeight
          : track;
    if (w.side) {
      hold(w.from, 1, w.key, track);
      hold(w.to - 1, 3, w.key, high);
    } else hold(w.from, 2, w.key, high);
    if (caption?.on === "source")
      hold(
        w.from,
        0,
        String(caption.row),
        captionHeight,
      );
    if (caption?.on === "target")
      hold(
        w.to - 1,
        4,
        String(caption.row),
        captionHeight,
      );
  }
  const deep = (gap: number) =>
    leave +
    sum(
      (bands.get(gap) ?? []).flatMap((b) => [
        ...b.values(),
      ]),
    ) +
    arrive -
    track;

  const placed = new Map<string, FlowNode>();
  const gapTop = new Map<number, number>([
    [-1, 0],
  ]);
  let y = bands.has(-1) ? deep(-1) : 0;
  lines.forEach((line, i) => {
    const tall = Math.max(
      ...line.map((n) => nodeSize(n).height),
    );
    for (const n of line)
      placed.set(n.id, {
        ...n,
        position: {
          x: across.get(n.id) ?? middle,
          y: y + tall / 2,
          z: 0,
        },
      });
    y += tall;
    gapTop.set(i, y);
    y += deep(i);
  });

  const level = (
    gap: number,
    band: number,
    key: string,
  ) => {
    let at =
      (gapTop.get(gap) ?? 0) + leave - track / 2;
    for (const [i, held] of (
      bands.get(gap) ?? []
    ).entries())
      for (const [k, high] of held) {
        if (i === band && k === key)
          return at + high / 2;
        at += high;
      }
    return at;
  };
  const lane = (side: Side, key: string) =>
    side === "left"
      ? left -
        4 -
        track * (lefts.get(key) ?? 0) -
        track / 2
      : width -
        right +
        4 +
        track * (rights.get(key) ?? 0) +
        track / 2;
  const routed = graph.edges.map((e): Edge => {
    const way = ways.get(e),
      s = placed.get(e.source),
      t = placed.get(e.target);
    if (!way || !s || !t) return e;
    const a = {
        x: s.position.x,
        y: s.position.y + nodeSize(s).height / 2,
      },
      b = {
        x: t.position.x,
        y: t.position.y - nodeSize(t).height / 2,
      };
    const { key, side } = way;
    const bends = side
      ? (() => {
          const x = lane(side, key),
            out = level(way.from, 1, key),
            back = level(way.to - 1, 3, key);
          return [
            { x: a.x, y: out },
            { x, y: out },
            { x, y: back },
            { x: b.x, y: back },
          ];
        })()
      : Math.abs(a.x - b.x) < 0.5
        ? []
        : [
            {
              x: a.x,
              y: level(way.from, 2, key),
            },
            {
              x: b.x,
              y: level(way.from, 2, key),
            },
          ];
    const {
      via,
      waypoints,
      sourceHandle,
      targetHandle,
      labelAt,
      ...rest
    } = e;
    const caption = captions.get(e);
    return {
      ...rest,
      path: [a, ...bends, b].map((p): Point3 => ({
        ...p,
        z: 0,
      })),
      ...(caption && {
        labelAt: {
          x: caption.x,
          y:
            caption.on === "source"
              ? level(
                  way.from,
                  0,
                  String(caption.row),
                )
              : caption.on === "target"
                ? level(
                    way.to - 1,
                    4,
                    String(caption.row),
                  )
                : side
                  ? level(way.to - 1, 3, key)
                  : level(way.from, 2, key),
        },
      }),
    };
  });
  return {
    nodes: graph.nodes.map(
      (n) => placed.get(n.id) ?? n,
    ),
    edges: routed,
  };
};

const extent = (graph: Graph) => {
  const points = [
    ...graph.nodes
      .filter((n) => !n.hidden)
      .flatMap((n) => {
        const { width, height } = nodeSize(n);
        return [-1, 1].map((k) => ({
          x: n.position.x + (k * width) / 2,
          y: n.position.y + (k * height) / 2,
        }));
      }),
    ...graph.edges.flatMap((e) => [
      ...(e.path ?? []),
      ...(e.waypoints ?? []),
      ...(e.via ?? []),
      ...(e.labelAt && e.label
        ? [-0.5, 0.5].map((k) => ({
            x:
              (e.labelAt?.x ?? 0) +
              k * captionWidth(e.label ?? ""),
            y: e.labelAt?.y ?? 0,
          }))
        : []),
    ]),
  ];
  const span = (ns: readonly number[]) => {
    const low = ns.length ? Math.min(...ns) : 0,
      high = ns.length ? Math.max(...ns) : 0;
    return {
      size: high - low,
      centre: (low + high) / 2,
    };
  };
  const x = span(points.map((p) => p.x)),
    y = span(points.map((p) => p.y));
  return {
    width: x.size,
    height: y.size,
    centre: { x: x.centre, y: y.centre },
  };
};

/** A drawing whose size on the page is the size of its
 * plan: no chart, no rooms, not turned. */
const flat = (flow: Flow) =>
  !flow.chart &&
  !flow.rooms &&
  flow.camera.yaw === 0 &&
  flow.camera.pitch === 0 &&
  flow.nodes.every((n) => n.position.z === 0);

const scaleAt = (graph: Graph, width: number) =>
  Math.min(
    1,
    Math.max(1, width - 2 * edge) /
      Math.max(1, extent(graph).width),
  );

/**
 * The flow as it is read in a frame `width` wide. One that
 * is readable there is returned as it is; a flat one that
 * is not is placed again, its cards narrowed and its rows
 * stacked. A chart, a room sheet and a turned view keep
 * their own geometry.
 */
export const reflow =
  (width: number): Change =>
  (flow) => {
    if (
      !flat(flow) ||
      scaleAt(flow, width) >= readable
    )
      return flow;
    const room = Math.max(1, width - 2 * edge);
    const nested = flow.nodes.some(
      (n) => n.group || n.parent !== undefined,
    );
    const shown = flow.nodes.filter(
      (n) => !n.hidden,
    );
    const next = nested
      ? // `arrange` keeps 48 of its width to itself
        arrange(
          {
            nodes: flow.nodes.map((n) =>
              n.group
                ? n
                : narrowed(n, cardFloor),
            ),
            edges: flow.edges.map(
              ({
                path,
                via,
                waypoints,
                labelAt,
                ...e
              }) => e,
            ),
          },
          { width: room + 48 },
        ).graph
      : column(
          { nodes: shown, edges: flow.edges },
          room,
        );
    if (
      scaleAt(next, width) <= scaleAt(flow, width)
    )
      return flow;
    const placed = new Map(
      next.nodes.map((n) => [n.id, n]),
    );
    return {
      ...flow,
      nodes: flow.nodes.map(
        (n) => placed.get(n.id) ?? n,
      ),
      edges: next.edges,
    };
  };

/**
 * The whole diagram in a frame `width` wide and as tall as
 * it needs: nothing is cropped and nothing is left to
 * scroll sideways. Call it with the flow as it was made,
 * and again whenever the measured width changes.
 */
export const fitWidth =
  (width: number): Change =>
  (flow) => {
    if (!flat(flow)) {
      const { x, y } = frameOf(flow);
      return fitFlow({
        ...flow,
        frame: {
          x: width,
          y: Math.ceil((y * width) / x),
        },
      });
    }
    const next = reflow(width)(flow);
    const { height, centre } = extent(next),
      scale = scaleAt(next, width),
      frame = {
        x: width,
        y: Math.ceil(height * scale + 2 * edge),
      };
    return {
      ...next,
      frame,
      camera: {
        ...next.camera,
        scale,
        origin: {
          x: frame.x / 2 - centre.x * scale,
          y: frame.y / 2 - centre.y * scale,
        },
      },
    };
  };
