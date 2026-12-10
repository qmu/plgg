import {
  grid,
  nodeSize,
} from "plgg-flow/nodeSize";
import type {
  FlowNode,
  Graph,
  Edge,
} from "./model";
import { planLayers } from "plgg-flow/autoLayout";

/**
 * Compound layered placement, a primitive for layers above:
 *
 * - containment (`parent`): members are laid out inside their
 *   container, which is sized to hold them; containers nest;
 * - attachment (`options.attached`): the edge's target sits
 *   beside its source, out of the main line;
 * - every other edge is laid out by `planLayers`.
 *
 * Each level's direction is chosen: the one whose sheet is
 * drawn largest in a frame of `options.width`.
 */
export type CompoundOptions = Readonly<{
  /** Frame width the sheet is read at, in px. */
  width?: number;
  /** Edges whose target is drawn attached beside its
   * source, outside the main flow. None by default. */
  attached?: (edge: Edge) => boolean;
}>;

type Way = "right" | "down";
type Policy = "square" | "same" | "cross";
type Block = {
  width: number;
  height: number;
  /** Offsets of every node of the block from its centre. */
  offsets: Map<string, { x: number; y: number }>;
  /** Explicit sizes of containers in the block. */
  frames: Map<
    string,
    { width: number; height: number }
  >;
  ways: string;
};

const pad = grid;
const viaMark = "\u0001via";
const viaKey = (
  s: string,
  t: string,
  i: number,
) => [viaMark, s, t, i].join("\u0000");
const header = 2 * grid;
const gap = grid;

const snap = (v: number) =>
  grid * Math.ceil(v / grid);

export const arrange = (
  graph: Graph,
  options: CompoundOptions = {},
): { graph: Graph; ways: string } => {
  const width = options.width ?? 736;
  const isSub = options.attached ?? (() => false);
  const ids = new Set(
    graph.nodes.map((n) => n.id),
  );
  const byId = new Map(
    graph.nodes.map((n) => [n.id, n]),
  );
  const parentOf = (id: string) => {
    const p = byId.get(id)?.parent;
    return p !== undefined && ids.has(p)
      ? p
      : undefined;
  };
  const children = new Map<string, string[]>();
  for (const n of graph.nodes) {
    const key = parentOf(n.id) ?? "";
    const list = children.get(key);
    if (list) list.push(n.id);
    else children.set(key, [n.id]);
  }
  // the member of `level` that holds id, if any
  const memberAt = (
    id: string,
    level: string,
  ): string | undefined => {
    let at: string | undefined = id;
    for (
      let i = 0;
      at !== undefined && i < 64;
      i++
    ) {
      const p: string = parentOf(at) ?? "";
      if (p === level) return at;
      at = p === "" ? undefined : p;
    }
    return undefined;
  };

  const memo = new Map<string, Block>();
  const layout = (
    level: string,
    way: Way,
    inner: Policy,
  ): Block => {
    const key = `${level}\u0000${way}\u0000${inner}`;
    const hit = memo.get(key);
    if (hit) return hit;
    const done = lay(level, way, inner);
    memo.set(key, done);
    return done;
  };
  const lay = (
    level: string,
    outer: Way,
    inner: Policy,
  ): Block => {
    const members = (children.get(level) ?? [])
      .slice()
      .sort();
    // each member's own block: a leaf, or a container
    const own = new Map<string, Block>();
    for (const id of members) {
      const n = byId.get(id)!;
      if (children.has(id)) {
        const ways: Way[] = ["right", "down"];
        const options = ways.map((w) =>
          layout(id, w, inner),
        );
        const pick =
          inner === "square"
            ? squarest(options)
            : inner === "same"
              ? options[
                  outer === "right" ? 0 : 1
                ]!
              : options[
                  outer === "right" ? 1 : 0
                ]!;
        const label = nodeSize({
          label: n.label,
        }).width;
        const w = snap(
          Math.max(
            pick.width + 2 * pad,
            label + 2 * pad,
          ),
        );
        const h = snap(
          pick.height + pad + header,
        );
        const offsets = new Map<
          string,
          { x: number; y: number }
        >([[id, { x: 0, y: 0 }]]);
        for (const [k, o] of pick.offsets)
          offsets.set(k, {
            x: o.x,
            y: o.y + (header - pad) / 2,
          });
        const frames = new Map(pick.frames);
        frames.set(id, { width: w, height: h });
        own.set(id, {
          width: w,
          height: h,
          offsets,
          frames,
          ways: `${id}:${pick.ways}`,
        });
      } else {
        const s = nodeSize(n);
        own.set(id, {
          width: s.width,
          height: s.height,
          offsets: new Map([
            [id, { x: 0, y: 0 }],
          ]),
          frames: new Map(),
          ways: "",
        });
      }
    }
    // servants follow their master (first sub edge wins)
    const master = new Map<string, string>();
    for (const e of graph.edges) {
      if (!isSub(e)) continue;
      const a = memberAt(e.source, level),
        b = memberAt(e.target, level);
      if (
        !a ||
        !b ||
        a !== e.source ||
        b !== e.target
      )
        continue;
      if (a === b || master.has(b)) continue;
      master.set(b, a);
    }
    const head = (id: string) => {
      let at = id;
      for (
        let i = 0;
        master.has(at) && i < 64;
        i++
      )
        at = master.get(at)!;
      return at;
    };
    const servants = new Map<string, string[]>();
    for (const id of members) {
      const h = head(id);
      if (h === id) continue;
      const list = servants.get(h);
      if (list) list.push(id);
      else servants.set(h, [id]);
    }
    const heads = members.filter(
      (id) => head(id) === id,
    );
    const lifted: Edge[] = [];
    const seen = new Set<string>();
    for (const e of graph.edges) {
      if (isSub(e)) continue;
      const a = memberAt(e.source, level),
        b = memberAt(e.target, level);
      if (!a || !b) continue;
      const s = head(a),
        t = head(b);
      if (s === t) continue;
      const key = s + "\u0000" + t;
      if (seen.has(key)) continue;
      seen.add(key);
      lifted.push({ source: s, target: t });
    }
    const attempt = (way: Way): Block => {
      // a head's cluster: the head, its servants stacked
      // across the flow beside it
      const cluster = new Map<string, Block>();
      for (const id of heads) {
        const base = own.get(id)!;
        const tail = (servants.get(id) ?? []).map(
          (s) => [s, own.get(s)!] as const,
        );
        if (!tail.length) {
          cluster.set(id, base);
          continue;
        }
        const offsets = new Map<
          string,
          { x: number; y: number }
        >();
        const frames = new Map(base.frames);
        let w: number, h: number;
        if (way === "right") {
          // servants under the head, in a row
          const row =
            tail.reduce(
              (s, [, b]) => s + b.width,
              0,
            ) +
            gap * (tail.length - 1);
          const low = Math.max(
            ...tail.map(([, b]) => b.height),
          );
          w = Math.max(base.width, row);
          h = base.height + gap + low;
          const top = -h / 2;
          for (const [k, o] of base.offsets)
            offsets.set(k, {
              x: o.x,
              y: o.y + top + base.height / 2,
            });
          let x = -row / 2;
          for (const [, b] of tail) {
            for (const [k, o] of b.offsets)
              offsets.set(k, {
                x: o.x + x + b.width / 2,
                y:
                  o.y +
                  top +
                  base.height +
                  gap +
                  b.height / 2,
              });
            for (const [k, f] of b.frames)
              frames.set(k, f);
            x += b.width + gap;
          }
        } else {
          // servants right of the head, in a column
          const column =
            tail.reduce(
              (s, [, b]) => s + b.height,
              0,
            ) +
            gap * (tail.length - 1);
          const wide = Math.max(
            ...tail.map(([, b]) => b.width),
          );
          w = base.width + gap + wide;
          h = Math.max(base.height, column);
          const left = -w / 2;
          for (const [k, o] of base.offsets)
            offsets.set(k, {
              x: o.x + left + base.width / 2,
              y: o.y,
            });
          let y = -column / 2;
          for (const [, b] of tail) {
            for (const [k, o] of b.offsets)
              offsets.set(k, {
                x:
                  o.x +
                  left +
                  base.width +
                  gap +
                  b.width / 2,
                y: o.y + y + b.height / 2,
              });
            for (const [k, f] of b.frames)
              frames.set(k, f);
            y += b.height + gap;
          }
        }
        // the head stays on the flow's line: the cluster
        // is centred on it, empty on the far side
        const at = offsets.get(id)!;
        let reachX = 0,
          reachY = 0;
        const sized = new Map(
          tail.map(([k, b]) => [k, b] as const),
        );
        for (const [k, o] of offsets) {
          const b = sized.get(k);
          const half =
            k === id
              ? {
                  x: base.width / 2,
                  y: base.height / 2,
                }
              : b
                ? {
                    x: b.width / 2,
                    y: b.height / 2,
                  }
                : { x: 0, y: 0 };
          offsets.set(k, {
            x: o.x - at.x,
            y: o.y - at.y,
          });
          reachX = Math.max(
            reachX,
            Math.abs(o.x - at.x) + half.x,
          );
          reachY = Math.max(
            reachY,
            Math.abs(o.y - at.y) + half.y,
          );
        }
        // alone at its level, the head has no line to
        // keep: the cluster is drawn tight
        if (heads.length > 1) {
          w = Math.max(w, 2 * reachX);
          h = Math.max(h, 2 * reachY);
        } else
          for (const [k, o] of offsets)
            offsets.set(k, {
              x: o.x + at.x,
              y: o.y + at.y,
            });
        cluster.set(id, {
          width: snap(w),
          height: snap(h),
          offsets,
          frames,
          ways: base.ways,
        });
      }
      const plan = planLayers(
        {
          nodes: heads.map((id) => ({
            id,
            label: "",
            width: cluster.get(id)!.width,
            height: cluster.get(id)!.height,
            position: { x: 0, y: 0, z: 0 },
          })),
          edges: lifted,
        },
        { direction: way },
      );
      const offsets = new Map<
        string,
        { x: number; y: number }
      >();
      const frames = new Map<
        string,
        { width: number; height: number }
      >();
      let left = Infinity,
        right = -Infinity,
        top = Infinity,
        bottom = -Infinity;
      for (const n of plan.graph.nodes) {
        const c = cluster.get(n.id)!;
        left = Math.min(
          left,
          n.position.x - c.width / 2,
        );
        right = Math.max(
          right,
          n.position.x + c.width / 2,
        );
        top = Math.min(
          top,
          n.position.y - c.height / 2,
        );
        bottom = Math.max(
          bottom,
          n.position.y + c.height / 2,
        );
      }
      const cx = (left + right) / 2,
        cy = (top + bottom) / 2;
      const ways: string[] = [];
      for (const n of plan.graph.nodes) {
        const c = cluster.get(n.id)!;
        for (const [k, o] of c.offsets)
          offsets.set(k, {
            x: o.x + n.position.x - cx,
            y: o.y + n.position.y - cy,
          });
        for (const [k, f] of c.frames)
          frames.set(k, f);
        if (c.ways) ways.push(c.ways);
        for (const s of servants.get(n.id) ??
          []) {
          const w = own.get(s)!.ways;
          if (w) ways.push(w);
        }
      }
      // a long or returning wire keeps the way the layout
      // left for it, carried as offsets so it moves with
      // the block
      plan.graph.edges.forEach((e, k) => {
        const l = lifted[k]!;
        if (
          !e.via?.length ||
          own.get(l.source)!.frames.size ||
          own.get(l.target)!.frames.size ||
          servants.has(l.source) ||
          servants.has(l.target)
        )
          return;
        e.via.forEach((p, i) =>
          offsets.set(
            viaKey(l.source, l.target, i),
            {
              x: p.x - cx,
              y: p.y - cy,
            },
          ),
        );
      });
      return {
        width: heads.length ? right - left : 0,
        height: heads.length ? bottom - top : 0,
        offsets,
        frames,
        ways: `${way}(${ways.join(",")})`,
      };
    };
    return attempt(outer);
  };

  // the scale a block is drawn at in the frame: the page
  // column is the width; a figure may grow to 1.1 × as tall
  const scale = (b: Block) =>
    Math.min(
      1,
      (width - 48) / Math.max(1, b.width),
      (width * 1.1) / Math.max(1, b.height),
    );
  // wires as straight lines between centres: how often
  // two of them cross (sharing an end is not a crossing)
  const crossings = (b: Block) => {
    const lines = graph.edges.flatMap((e) => {
      const p = b.offsets.get(e.source),
        q = b.offsets.get(e.target);
      return p && q && e.source !== e.target
        ? [{ e, p, q }]
        : [];
    });
    const side = (
      a: { x: number; y: number },
      c: { x: number; y: number },
      d: { x: number; y: number },
    ) =>
      Math.sign(
        (c.x - a.x) * (d.y - a.y) -
          (c.y - a.y) * (d.x - a.x),
      );
    let n = 0;
    for (let i = 0; i < lines.length; i++)
      for (let j = i + 1; j < lines.length; j++) {
        const u = lines[i]!,
          v = lines[j]!;
        const ends = new Set([
          u.e.source,
          u.e.target,
          v.e.source,
          v.e.target,
        ]);
        if (ends.size < 4) continue;
        if (
          side(u.p, u.q, v.p) *
            side(u.p, u.q, v.q) <
            0 &&
          side(v.p, v.q, u.p) *
            side(v.p, v.q, u.q) <
            0
        )
          n++;
      }
    return n;
  };
  // legibility: the scale it is drawn at, each crossing
  // costing a tenth of it
  const legible = (b: Block) =>
    scale(b) * Math.pow(0.9, crossings(b));
  const best = (candidates: readonly Block[]) =>
    candidates.reduce((a, b) =>
      legible(b) > legible(a) + 0.02 ||
      (Math.abs(legible(b) - legible(a)) <=
        0.02 &&
        b.width * b.height <
          a.width * a.height * 0.85)
        ? b
        : a,
    );
  const policies: readonly Policy[] = [
    "square",
    "cross",
    "same",
  ];
  const result = best(
    policies.flatMap((p) => [
      layout("", "right", p),
      layout("", "down", p),
    ]),
  );
  const nodes = graph.nodes.map((n): FlowNode => {
    const o = result.offsets.get(n.id);
    const f = result.frames.get(n.id);
    return {
      ...n,
      ...(f && {
        group: true,
        width: f.width,
        height: f.height,
      }),
      position: {
        x: o ? o.x : 0,
        y: o ? o.y : 0,
        z: 0,
      },
    };
  });
  // an attached wire is drawn square and leaves its
  // master on the side its servant stands
  const placed = new Map(
    nodes.map((n) => [n.id, n]),
  );
  const routed = (e: Edge): Edge => {
    const via: { x: number; y: number }[] = [];
    for (let i = 0; ; i++) {
      const p = result.offsets.get(
        viaKey(e.source, e.target, i),
      );
      if (!p) break;
      via.push(p);
    }
    if (!via.length) return e;
    const s = placed.get(e.source),
      t = placed.get(e.target);
    if (!s || !t) return { ...e, via };
    // the wire leaves toward its route and arrives from it
    const toward = (
      from: FlowNode,
      p: { x: number; y: number },
    ) => {
      const dx = p.x - from.position.x,
        dy = p.y - from.position.y;
      const size = nodeSize(from);
      return Math.abs(dx) / size.width >
        Math.abs(dy) / size.height
        ? dx > 0
          ? "right"
          : "left"
        : dy > 0
          ? "bottom"
          : "top";
    };
    return {
      ...e,
      via,
      sourceHandle: toward(s, via[0]!),
      targetHandle: toward(
        t,
        via[via.length - 1]!,
      ),
    };
  };
  const beside = (e: Edge): Edge => {
    const s = placed.get(e.source),
      t = placed.get(e.target);
    if (!s || !t || !isSub(e)) return routed(e);
    const dx = t.position.x - s.position.x,
      dy = t.position.y - s.position.y;
    const across =
      Math.abs(dx) >=
      (nodeSize(s).width + nodeSize(t).width) / 2;
    return {
      ...e,
      route: "step",
      sourceHandle: across
        ? dx > 0
          ? "right"
          : "left"
        : dy > 0
          ? "bottom"
          : "top",
      targetHandle: across
        ? dx > 0
          ? "left"
          : "right"
        : dy > 0
          ? "top"
          : "bottom",
    };
  };
  return {
    ways: result.ways,
    graph: {
      ...graph,
      nodes,
      edges: graph.edges.map(beside),
    },
  };
};

const squarest = (blocks: readonly Block[]) =>
  blocks.reduce((a, b) => {
    const r = (x: Block) =>
      Math.max(x.width, x.height) /
      Math.max(1, Math.min(x.width, x.height));
    return r(b) < r(a) ? b : a;
  });
