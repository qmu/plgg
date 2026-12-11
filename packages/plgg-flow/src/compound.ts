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

// a frame's room around its members: a deep nest (four
// frames or more) gives each a half step, so the room it
// spends does not shrink its cards out of reading
const roomFor = (nodes: readonly FlowNode[]) => {
  const by = new Map(nodes.map((n) => [n.id, n]));
  const depth = (n: FlowNode, k = 0): number =>
    n.parent === undefined || k > nodes.length
      ? 0
      : 1 + depth(by.get(n.parent) ?? n, k + 1);
  return Math.max(
    0,
    ...nodes.map((n) => depth(n)),
  ) >= 4
    ? grid / 2
    : grid;
};
const viaMark = "\u0001via";
const treeKey = (s: string, t: string) =>
  ["\u0001tree", s, t].join("\u0000");
const viaKey = (
  s: string,
  t: string,
  i: number,
) => [viaMark, s, t, i].join("\u0000");
const gap = grid;

const snap = (v: number) =>
  grid * Math.ceil(v / grid);

export const arrange = (
  input: Graph,
  options: CompoundOptions = {},
): { graph: Graph; ways: string } => {
  const width = options.width ?? 736;
  // a frame keeps the same room above its members as
  // below and beside them; its name sits on the top edge
  // (the top keeps a full step even in a deep nest:
  // it holds the frame's name)
  const pad = roomFor(input.nodes),
    header = grid;
  // the result depends on what is written, not its order
  const key = (e: Edge) =>
    JSON.stringify([
      e.source,
      e.target,
      e.label ?? "",
      e.data ?? {},
    ]);
  const graph: Graph = {
    ...input,
    edges: input.edges
      .slice()
      .sort((a, b) =>
        key(a) < key(b)
          ? -1
          : key(a) > key(b)
            ? 1
            : 0,
      ),
  };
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
    room: number,
  ): Block => {
    const key = `${level}\u0000${way}\u0000${inner}`;
    const hit = memo.get(key);
    if (hit) return hit;
    const done = lay(level, way, inner, room);
    memo.set(key, done);
    return done;
  };
  const lay = (
    level: string,
    outer: Way,
    inner: Policy,
    room: number,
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
          layout(id, w, inner, room - 2 * pad),
        );
        // members with no wire among them stand across the
        // flow that reaches them, side by side
        const loose = !graph.edges.some((e) => {
          const a = memberAt(e.source, id),
            b = memberAt(e.target, id);
          return (
            a !== undefined &&
            b !== undefined &&
            a !== b
          );
        });
        // a flow that reaches into the container runs
        // through it in its own direction
        const inside = (x: string) =>
          memberAt(x, id) !== undefined;
        const through = graph.edges.some(
          (e) =>
            !isSub(e) &&
            inside(e.source) !== inside(e.target),
        );
        const pick =
          inner === "square" && !loose && !through
            ? squarest(options)
            : inner === "same" || loose || through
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
    // head pairs whose wire carries a name
    const named = new Set<string>();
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
      if (e.label) {
        named.add(key);
        named.add(t + "\u0000" + s);
      }
      if (seen.has(key)) continue;
      seen.add(key);
      lifted.push({ source: s, target: t });
    }
    const clustersFor = (
      way: Way,
      along: boolean,
    ) => {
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
        // servants stack beside the head, split over both
        // sides when the head is on a line it must keep
        // along the flow only for a master wired to
        // nothing: on a wired one it would block its line
        // (a wire leaving its container counts too)
        const unwired = !graph.edges.some(
          (e) =>
            !isSub(e) &&
            (e.source === id || e.target === id),
        );
        // alone in its container, a wired master's line
        // leaves the container in a direction unknown here:
        // its servants flank it on its own row
        const lone =
          heads.length === 1 &&
          !unwired &&
          !along;
        const below = lone
          ? false
          : (way === "right") !==
            (along && unwired);
        // a wired master's other form keeps all its
        // servants in one column on one side
        const split =
          lone ||
          (heads.length > 1 &&
            !(along && !unwired));
        const sidesOf = [
          tail.filter(
            (_, i) => !split || i % 2 === 0,
          ),
          tail.filter(
            (_, i) => split && i % 2 === 1,
          ),
        ];
        for (const [k, o] of base.offsets)
          offsets.set(k, { x: o.x, y: o.y });
        // A fan keeps its usual lead where it fits. On a
        // narrow shelf leave two grid steps for each arrow,
        // so the wire bends and still meets its card square
        // before spending width on a longer lead.
        const flanks = sidesOf.filter(
          (side) => side.length > 0,
        );
        const occupied = flanks.reduce(
          (total, side) =>
            total +
            Math.max(
              ...side.map(([, b]) => b.width),
            ),
          base.width,
        );
        const reach = below
          ? 4 * gap
          : gap *
            Math.max(
              2,
              Math.min(
                4,
                Math.floor(
                  (room - occupied) /
                    (flanks.length * gap),
                ),
              ),
            );
        sidesOf.forEach((group, sideIndex) => {
          if (!group.length) return;
          const sign = sideIndex === 0 ? 1 : -1;
          const along = group.reduce(
            (sum, [, b]) =>
              sum + (below ? b.width : b.height),
            gap * (group.length - 1),
          );
          let run = -along / 2;
          for (const [, b] of group) {
            const cx = below
              ? run + b.width / 2
              : sign *
                (base.width / 2 +
                  reach +
                  b.width / 2);
            const cy = below
              ? sign *
                (base.height / 2 +
                  reach +
                  b.height / 2)
              : run + b.height / 2;
            for (const [k, o] of b.offsets)
              offsets.set(k, {
                x: o.x + cx,
                y: o.y + cy,
              });
            for (const [k, f] of b.frames)
              frames.set(k, f);
            run +=
              (below ? b.width : b.height) + gap;
          }
        });
        // the box around them all, centred
        const sizedNow = new Map(
          tail.map(([k, b]) => [k, b] as const),
        );
        let l = Infinity,
          r = -Infinity,
          t = Infinity,
          bt = -Infinity;
        for (const [k, o] of offsets) {
          const b = sizedNow.get(k);
          const hw =
            k === id
              ? base.width / 2
              : b
                ? b.width / 2
                : 0;
          const hh =
            k === id
              ? base.height / 2
              : b
                ? b.height / 2
                : 0;
          l = Math.min(l, o.x - hw);
          r = Math.max(r, o.x + hw);
          t = Math.min(t, o.y - hh);
          bt = Math.max(bt, o.y + hh);
        }
        w = r - l;
        h = bt - t;
        for (const [k, o] of offsets)
          offsets.set(k, {
            x: o.x - (l + r) / 2,
            y: o.y - (t + bt) / 2,
          });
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
        // alone at its level, or wired to nothing there,
        // the head has no line to keep: drawn tight
        const wired = lifted.some(
          (e) =>
            e.source === id || e.target === id,
        );
        // (the one-column form is tight too: it trades a
        // jog in the line for a narrower drawing)
        if (heads.length > 1 && wired && split) {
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
      return cluster;
    };
    // a forest read as an outline: each child a row under
    // its parent, indented one step
    const outline = (
      columns = 1,
    ): Block | undefined => {
      const parents = new Map<string, string>();
      for (const e of lifted) {
        if (parents.has(e.target))
          return undefined;
        parents.set(e.target, e.source);
      }
      const kids = new Map<string, string[]>();
      for (const [c, p] of parents) {
        const list = kids.get(p);
        if (list) list.push(c);
        else kids.set(p, [c]);
      }
      const roots = heads.filter(
        (h) => !parents.has(h),
      );
      if (!roots.length || lifted.length < 3)
        return undefined;
      const cluster = clustersFor("down", false);
      const rows: {
        id: string;
        depth: number;
      }[] = [];
      const seen = new Set<string>();
      const visit = (
        id: string,
        depth: number,
      ) => {
        if (seen.has(id)) return;
        seen.add(id);
        rows.push({ id, depth });
        for (const c of (
          kids.get(id) ?? []
        ).sort())
          visit(c, depth + 1);
      };
      for (const r of roots) visit(r, 0);
      if (rows.length !== heads.length)
        return undefined;
      const indent = 2 * grid;
      const offsets = new Map<
        string,
        { x: number; y: number }
      >();
      const frames = new Map<
        string,
        { width: number; height: number }
      >();
      // a long list folds into columns under its root: a
      // branch of the root never splits between columns
      const lone = roots.length === 1;
      if (columns > 1 && !lone) return undefined;
      const branches: (typeof rows)[] = [];
      for (const r of rows.slice(lone ? 1 : 0))
        if (
          r.depth === (lone ? 1 : 0) ||
          !branches.length
        )
          branches.push([r]);
        else
          branches[branches.length - 1]!.push(r);
      if (columns > branches.length)
        return undefined;
      const tall = (b: typeof rows) =>
        b.reduce(
          (t, r) =>
            t + cluster.get(r.id)!.height + gap,
          0,
        );
      const total = branches.reduce(
        (t, b) => t + tall(b),
        0,
      );
      const stacks: (typeof rows)[] = [[]];
      let filled = 0;
      for (const b of branches) {
        const last = stacks[stacks.length - 1]!;
        if (
          last.length &&
          stacks.length < columns &&
          filled + tall(b) / 2 >
            (total * stacks.length) / columns
        )
          stacks.push([...b]);
        else last.push(...b);
        filled += tall(b);
      }
      if (stacks.length !== columns)
        return undefined;
      const placed: {
        id: string;
        x: number;
        y: number;
      }[] = [];
      const centre = new Map<string, number>();
      // where a folded wire leaves the root's trunk
      const bus = new Map<
        string,
        { x: number; y: number }
      >();
      let width = 0,
        height = 0,
        top = 0,
        x0 = 0;
      if (lone && columns > 1) {
        const r = rows[0]!,
          c = cluster.get(r.id)!;
        centre.set(r.id, c.width / 2);
        placed.push({
          id: r.id,
          x: c.width / 2,
          y: c.height / 2,
        });
        width = c.width;
        top = c.height + 2 * gap;
        // the first column hangs from the root's own trunk
        x0 = c.width / 2;
      }
      const busY = top - gap;
      for (const [k, stack] of (columns > 1
        ? stacks
        : [rows]
      ).entries()) {
        let y = top,
          right = x0;
        for (const { id, depth } of stack) {
          const c = cluster.get(id)!;
          const p = parents.get(id);
          const left =
            p === undefined
              ? depth * indent
              : columns > 1 && p === rows[0]!.id
                ? x0 + grid
                : centre.get(p)! + grid;
          const x = left + c.width / 2;
          centre.set(id, x);
          placed.push({
            id,
            x,
            y: y + c.height / 2,
          });
          if (
            columns > 1 &&
            p === rows[0]!.id &&
            k > 0
          )
            bus.set(treeKey(p, id), {
              x: x0,
              y: busY,
            });
          right = Math.max(
            right,
            x + c.width / 2,
          );
          y += c.height + gap;
        }
        width = Math.max(width, right);
        height = Math.max(height, y - gap);
        x0 = right + 3 * grid;
      }
      for (const p of placed) {
        const c = cluster.get(p.id)!;
        for (const [k, o] of c.offsets)
          offsets.set(k, {
            x: o.x + p.x - width / 2,
            y: o.y + p.y - height / 2,
          });
        for (const [k, f] of c.frames)
          frames.set(k, f);
      }
      for (const [c, p] of parents) {
        const b = bus.get(treeKey(p, c));
        offsets.set(
          treeKey(p, c),
          b
            ? {
                x: b.x - width / 2,
                y: b.y - height / 2,
              }
            : { x: NaN, y: NaN },
        );
      }
      return {
        width,
        height,
        offsets,
        frames,
        ways: `outline(${columns})`,
      };
    };
    const attempt = (
      way: Way,
      along: boolean,
      only?: ReadonlySet<string>,
    ): Block => {
      const cluster = clustersFor(way, along);
      const these = only
        ? heads.filter((h) => only.has(h))
        : heads;
      const links = only
        ? lifted.filter((e) => only.has(e.source))
        : lifted;
      const layered = planLayers(
        {
          nodes: these.map((id) => ({
            id,
            label: "",
            width: cluster.get(id)!.width,
            height: cluster.get(id)!.height,
            position: { x: 0, y: 0, z: 0 },
          })),
          edges: links,
        },
        { direction: way },
      );
      // a cluster with no wire at its level has no line
      // to keep: it starts where its layer starts
      const axis = way === "down" ? "y" : "x";
      const extent = (id: string) =>
        axis === "y"
          ? cluster.get(id)!.height
          : cluster.get(id)!.width;
      const loose = (id: string) =>
        (servants.get(id)?.length ?? 0) > 0 &&
        !links.some(
          (e) =>
            e.source === id || e.target === id,
        );
      const topped = {
        ...layered,
        graph: {
          ...layered.graph,
          nodes: layered.graph.nodes.map((n) => {
            if (!loose(n.id)) return n;
            const own =
              layered.graph.nodes.filter(
                (m) =>
                  Math.abs(
                    m.position[axis] -
                      n.position[axis],
                  ) <
                    extent(n.id) / 2 &&
                  !loose(m.id),
              );
            if (!own.length) return n;
            const top = Math.min(
              ...own.map(
                (m) =>
                  m.position[axis] -
                  extent(m.id) / 2,
              ),
            );
            return {
              ...n,
              position: {
                ...n.position,
                [axis]: top + extent(n.id) / 2,
              },
            };
          }),
        },
      };
      // a master drawn off its cluster's middle keeps the
      // line it stands on: the plain blocks above and below
      // it move onto the master where they meet nothing
      const cross = axis === "y" ? "x" : "y";
      const span = (id: string) =>
        cross === "x"
          ? cluster.get(id)!.width
          : cluster.get(id)!.height;
      const shifted = topped.graph.nodes.slice();
      for (const h of topped.graph.nodes) {
        const by =
          cluster.get(h.id)!.offsets.get(h.id)?.[
            cross
          ] ?? 0;
        if (!servants.get(h.id)?.length || !by)
          continue;
        shifted.forEach((m, k) => {
          if (
            m.id === h.id ||
            servants.get(m.id)?.length ||
            Math.abs(
              m.position[cross] -
                h.position[cross],
            ) > 0.5 ||
            !links.some(
              (e) =>
                e.source === m.id ||
                e.target === m.id,
            )
          )
            return;
          const at = m.position[cross] + by;
          const clear = shifted.every(
            (q) =>
              q.id === m.id ||
              Math.abs(
                q.position[axis] -
                  m.position[axis],
              ) >=
                (extent(q.id) + extent(m.id)) /
                  2 ||
              Math.abs(q.position[cross] - at) >=
                (span(q.id) + span(m.id)) / 2 +
                  gap,
          );
          if (clear)
            shifted[k] = {
              ...m,
              position: {
                ...m.position,
                [cross]: at,
              },
            };
        });
      }
      const plan = {
        ...topped,
        graph: {
          ...topped.graph,
          nodes: shifted,
        },
      };
      const offsets = new Map<
        string,
        { x: number; y: number }
      >();
      const frames = new Map<
        string,
        { width: number; height: number }
      >();
      // a downward row wider than the column is staggered
      // into two alternating rows
      // a row: boxes whose heights overlap
      const rowsBy: (typeof plan.graph.nodes)[number][][] =
        [];
      {
        const half = (id: string) =>
          cluster.get(id)!.height / 2;
        let bottom = -Infinity;
        for (const n of plan.graph.nodes
          .slice()
          .sort(
            (a, b) =>
              a.position.y -
                half(a.id) -
                (b.position.y - half(b.id)) ||
              (a.id < b.id ? -1 : 1),
          )) {
          const top = n.position.y - half(n.id);
          if (top < bottom && rowsBy.length)
            rowsBy[rowsBy.length - 1]!.push(n);
          else rowsBy.push([n]);
          bottom = Math.max(
            top < bottom ? bottom : -Infinity,
            n.position.y + half(n.id),
          );
        }
      }
      const moved = new Map<
        string,
        { x: number; y: number }
      >();
      let drop = 0;
      let staggered = false;
      // a downward gap wider than its wires need closes up:
      // marks pair a row's first top with how far it moved
      const marks: {
        from: number;
        to: number;
        at: number;
        by: number;
      }[] = [];
      let floor = -Infinity;
      const rowOf = new Map<string, number>();
      rowsBy.forEach((row, i) =>
        row.forEach((n) => rowOf.set(n.id, i)),
      );
      for (const [ri, row] of rowsBy.entries()) {
        const size = (id: string) =>
          cluster.get(id)!;
        if (way === "down" && ri > 0) {
          const top = Math.min(
            ...row.map(
              (n) =>
                n.position.y -
                size(n.id).height / 2,
            ),
          );
          const reach = Math.max(
            0,
            ...links
              .filter(
                (e) =>
                  rowOf.get(e.target) === ri ||
                  rowOf.get(e.source) === ri,
              )
              .map((e) => {
                const a = plan.graph.nodes.find(
                  (n) => n.id === e.source,
                )!;
                const b = plan.graph.nodes.find(
                  (n) => n.id === e.target,
                )!;
                return Math.abs(
                  a.position.x - b.position.x,
                );
              }),
          );
          // a named wire across the gap keeps room for its
          // name with the line showing above and below it
          const naming = links.some(
            (e) =>
              (rowOf.get(e.target) === ri ||
                rowOf.get(e.source) === ri) &&
              named.has(
                e.source + "\u0000" + e.target,
              ),
          );
          // a straight drop needs only room for its arrow
          const want = Math.max(
            reach ? 3 * grid : 2 * grid,
            snap(0.35 * reach),
            naming ? 5 * grid : 0,
          );
          const now = top + drop - floor;
          const before = drop;
          if (now > want) drop -= now - want;
          marks.push({
            from: floor - before,
            to: top,
            at: floor,
            by: drop,
          });
        }
        const span =
          Math.max(
            ...row.map(
              (n) =>
                n.position.x +
                size(n.id).width / 2,
            ),
          ) -
          Math.min(
            ...row.map(
              (n) =>
                n.position.x -
                size(n.id).width / 2,
            ),
          );
        const tall = Math.max(
          ...row.map((n) => size(n.id).height),
        );
        if (
          way !== "down" ||
          row.length < 3 ||
          // a row a little too wide keeps its line: the
          // sheet shrinks a step rather than zigzag it
          span <= room * 1.2
        ) {
          for (const n of row)
            moved.set(n.id, {
              x: n.position.x,
              y: n.position.y + drop,
            });
          floor = Math.max(
            ...row.map(
              (n) =>
                n.position.y +
                drop +
                size(n.id).height / 2,
            ),
          );
          continue;
        }
        staggered = true;
        const sorted = row
          .slice()
          .sort(
            (a, b) => a.position.x - b.position.x,
          );
        const cx =
          sorted.reduce(
            (t, n) => t + n.position.x,
            0,
          ) / sorted.length;
        const pitch =
          Math.max(
            ...row.map((n) => size(n.id).width),
          ) + gap;
        const halves = [
          sorted.filter((_, i) => i % 2 === 0),
          sorted.filter((_, i) => i % 2 === 1),
        ];
        halves.forEach((half, h) =>
          half.forEach((n, k) =>
            moved.set(n.id, {
              x:
                cx +
                (k - (half.length - 1) / 2) *
                  pitch +
                (h === 1 ? pitch / 2 : 0) -
                (halves[1]!.length
                  ? pitch / 4
                  : 0),
              y:
                n.position.y +
                drop +
                h * (tall + gap),
            }),
          ),
        );
        drop += tall + gap;
        floor = Math.max(
          ...row.map(
            (n) =>
              moved.get(n.id)!.y +
              size(n.id).height / 2,
          ),
        );
      }
      // a node tied only to a staggered one follows it
      if (staggered) {
        const shifted = new Set(
          plan.graph.nodes
            .filter(
              (n) =>
                moved.get(n.id)!.x !==
                n.position.x,
            )
            .map((n) => n.id),
        );
        for (const n of plan.graph.nodes) {
          if (shifted.has(n.id)) continue;
          const peers = links.flatMap((e) =>
            e.source === n.id
              ? [e.target]
              : e.target === n.id
                ? [e.source]
                : [],
          );
          const lead = peers.filter((p) =>
            shifted.has(p),
          );
          if (
            peers.length > 2 ||
            lead.length !== 1
          )
            continue;
          const at = moved.get(n.id)!;
          const x = moved.get(lead[0]!)!.x;
          const me = cluster.get(n.id)!;
          const clear = plan.graph.nodes.every(
            (m) => {
              if (m.id === n.id) return true;
              const o = moved.get(m.id)!;
              const c = cluster.get(m.id)!;
              return (
                Math.abs(o.x - x) >=
                  (me.width + c.width) / 2 +
                    gap ||
                Math.abs(o.y - at.y) >=
                  (me.height + c.height) / 2 + gap
              );
            },
          );
          if (clear)
            moved.set(n.id, { x, y: at.y });
        }
      }
      // a bend between two rows moves as they close up
      const closed = (y: number) => {
        let by = 0;
        for (const m of marks) {
          if (y >= m.to) by = m.by;
          else if (y > m.from)
            return (
              m.at +
              ((y - m.from) *
                (m.to + m.by - m.at)) /
                (m.to - m.from)
            );
        }
        return y + by;
      };
      const laid = plan.graph.nodes.map((n) => ({
        ...n,
        position: {
          ...n.position,
          ...moved.get(n.id)!,
        },
      }));
      let left = Infinity,
        right = -Infinity,
        top = Infinity,
        bottom = -Infinity;
      for (const n of laid) {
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
      for (const n of laid) {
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
        const l = links[k]!;
        if (
          staggered ||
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
              y: closed(p.y) - cy,
            },
          ),
        );
      });
      return {
        width: heads.length ? right - left : 0,
        height: heads.length ? bottom - top : 0,
        offsets,
        frames,
        ways: `${way}${staggered ? "~" : ""}(${ways.join(",")})`,
      };
    };
    const shelve = (
      way: Way,
    ): Block | undefined => {
      const group = new Map(
        heads.map((h) => [h, h]),
      );
      const find = (h: string): string => {
        const p = group.get(h)!;
        return p === h ? h : find(p);
      };
      for (const e of lifted)
        group.set(find(e.source), find(e.target));
      const parts = new Map<
        string,
        Set<string>
      >();
      for (const h of heads) {
        const r = find(h);
        const set =
          parts.get(r) ?? new Set<string>();
        set.add(h);
        parts.set(r, set);
      }
      if (parts.size < 2) return undefined;
      const blocks = [...parts.values()]
        .map((only) => attempt(way, false, only))
        .sort(
          (a, b) =>
            b.height - a.height ||
            b.width - a.width,
        );
      const room = Math.max(
        ...blocks.map((b) => b.width),
        width - 48,
      );
      // shelves: left to right, wrapping at the column
      const offsets = new Map<
        string,
        { x: number; y: number }
      >();
      const frames = new Map<
        string,
        { width: number; height: number }
      >();
      let x = 0,
        y = 0,
        shelf = 0,
        wide = 0;
      const placed: {
        b: Block;
        x: number;
        y: number;
      }[] = [];
      // a shelf's columns: a block that would wrap first
      // tries the room left under a taller one
      let columns: {
        x: number;
        width: number;
        bottom: number;
      }[] = [];
      for (const b of blocks) {
        if (x > 0 && x + b.width > room) {
          const under = columns.find(
            (c) =>
              b.width <= c.width &&
              c.bottom + 3 * gap + b.height <=
                y + shelf,
          );
          if (under) {
            placed.push({
              b,
              x: under.x,
              y: under.bottom + 3 * gap,
            });
            under.bottom += 3 * gap + b.height;
            continue;
          }
          y += shelf + 3 * gap;
          x = 0;
          shelf = 0;
          columns = [];
        }
        placed.push({ b, x, y });
        columns.push({
          x,
          width: b.width,
          bottom: y + b.height,
        });
        x += b.width + 3 * gap;
        shelf = Math.max(shelf, b.height);
        wide = Math.max(wide, x - 3 * gap);
      }
      const tall = y + shelf;
      for (const { b, x: bx, y: by } of placed) {
        for (const [k, o] of b.offsets)
          offsets.set(k, {
            x: o.x + bx + b.width / 2 - wide / 2,
            y: o.y + by + b.height / 2 - tall / 2,
          });
        for (const [k, f] of b.frames)
          frames.set(k, f);
      }
      return {
        width: wide,
        height: tall,
        offsets,
        frames,
        ways: `shelf(${blocks.map((b) => b.ways).join(",")})`,
      };
    };
    // servants stand across the flow, or along it when
    // that draws the sheet larger
    const across = attempt(outer, false);
    const other = servants.size
      ? attempt(outer, true)
      : undefined;
    // Keep the main line straight unless the other fan is
    // clearer. A fan that alone fits the column needs no
    // extra margin of improvement to win.
    const fitsColumn =
      other &&
      other.width <= room &&
      across.width > room;
    const layered =
      other &&
      legible(other) * (fitsColumn ? 1 : 0.9) >
        legible(across)
        ? other
        : across;
    // the outline only where it reads clearly larger
    const tree = [1, 2, 3, 4]
      .map((k) => outline(k))
      .filter((b): b is Block => b !== undefined)
      .reduce<Block | undefined>(
        (a, b) =>
          a === undefined ||
          legible(b) > legible(a) + 0.02
            ? b
            : a,
        undefined,
      );
    const chosen =
      tree &&
      legible(tree) > legible(layered) + 0.02
        ? tree
        : layered;
    // separate groups shelved in rows that fit the column,
    // where that reads clearly larger
    const shelved = shelve(outer);
    return shelved &&
      legible(shelved) > legible(chosen) + 0.02
      ? shelved
      : chosen;
  };

  // the scale a block is drawn at in the frame: the page
  // column is the width; a figure may grow to 1.1 × as tall,
  // and never less than 760, the tallest board: a narrow page scrolls
  const scale = (b: Block) =>
    Math.min(
      1,
      (width - 48) / Math.max(1, b.width),
      Math.max(width * 1.1, 760) /
        Math.max(1, b.height),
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
  // the outline is the fallback form: it wins only
  // where the layered drawing would be clearly smaller
  // how much of the column's width the figure uses: a
  // figure as wide as the column wastes no page
  const fill = (b: Block) =>
    Math.min(
      1,
      (b.width * scale(b)) / (width - 48),
    );
  const legible = (b: Block) =>
    scale(b) *
    Math.pow(0.9, crossings(b)) *
    (b.ways.startsWith("outline") ? 0.95 : 1) *
    // a staggered row breaks the rank's line
    (b.ways.includes("~") ? 0.93 : 1) *
    (0.9 + 0.1 * fill(b));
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
      layout("", "right", p, width - 48),
      layout("", "down", p, width - 48),
    ]),
  );
  const laid = graph.nodes.map((n): FlowNode => {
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
  const nodes = evenFrames(laid, pad);
  // an attached wire is drawn square and leaves its
  // master on the side its servant stands
  const placed = new Map(
    nodes.map((n) => [n.id, n]),
  );
  const routed = (e: Edge): Edge =>
    result.offsets.has(
      treeKey(e.source, e.target),
    )
      ? trunk(e)
      : viaRouted(e);
  // an outline wire drops down its parent's trunk and turns
  // into the child: siblings share the trunk
  const trunk = (e: Edge): Edge => {
    const s = placed.get(e.source)!,
      t = placed.get(e.target)!,
      fold = result.offsets.get(
        treeKey(e.source, e.target),
      )!;
    return {
      ...e,
      route: "step",
      sourceHandle: "bottom",
      targetHandle: "left",
      waypoints: Number.isNaN(fold.x)
        ? [
            {
              x: s.position.x,
              y: t.position.y,
              z: 0,
            },
          ]
        : [
            // down the root's trunk to the bus, then along
            { x: s.position.x, y: fold.y, z: 0 },
            { x: fold.x, y: fold.y, z: 0 },
            { x: fold.x, y: t.position.y, z: 0 },
          ],
    };
  };
  const viaRouted = (e: Edge): Edge => {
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
      edges: input.edges.map(beside),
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

/**
 * Frames stacked in one column take the widest one's width,
 * and frames standing in one row the tallest one's height,
 * so their edges line up; a frame grows only where it meets
 * nothing and stays inside its own container.
 */
const evenFrames = (
  laid: readonly FlowNode[],
  pad: number,
): FlowNode[] => {
  const nodes = laid.map((n) => ({ ...n }));
  const by = new Map(nodes.map((n) => [n.id, n]));
  const depth = (n: FlowNode): number =>
    n.parent === undefined
      ? 0
      : 1 + depth(by.get(n.parent) ?? n);
  const box = (n: FlowNode) => {
    const s = nodeSize(n);
    return {
      left: n.position.x - s.width / 2,
      right: n.position.x + s.width / 2,
      top: n.position.y - s.height / 2,
      bottom: n.position.y + s.height / 2,
    };
  };
  const meets = (
    a: ReturnType<typeof box>,
    b: ReturnType<typeof box>,
  ) =>
    a.left < b.right - 0.5 &&
    b.left < a.right - 0.5 &&
    a.top < b.bottom - 0.5 &&
    b.top < a.bottom - 0.5;
  const frames = nodes
    .filter((n) => n.group)
    .sort(
      (a, b) =>
        depth(a) - depth(b) ||
        (a.id < b.id ? -1 : 1),
    );
  const levels = [
    ...new Set(frames.map((n) => depth(n))),
  ];
  for (const level of levels)
    for (const along of ["x", "y"] as const) {
      const at = frames.filter(
        (n) => depth(n) === level,
      );
      const lines = new Map<string, FlowNode[]>();
      for (const n of at) {
        const k = `${n.parent ?? ""}\u0000${Math.round(
          n.position[along],
        )}`;
        lines.set(k, [
          ...(lines.get(k) ?? []),
          n,
        ]);
      }
      for (const line of lines.values()) {
        if (line.length < 2) continue;
        const most = Math.max(
          ...line.map((n) =>
            along === "x"
              ? nodeSize(n).width
              : nodeSize(n).height,
          ),
        );
        for (const n of line) {
          const grown: FlowNode =
            along === "x"
              ? { ...n, width: most }
              : { ...n, height: most };
          const g = box(grown);
          const holder =
            n.parent === undefined
              ? undefined
              : by.get(n.parent);
          const inside =
            holder === undefined ||
            (() => {
              const h = box(holder);
              return (
                g.left >= h.left + pad - 0.5 &&
                g.right <= h.right - pad + 0.5 &&
                g.top >= h.top + pad - 0.5 &&
                g.bottom <= h.bottom - pad + 0.5
              );
            })();
          const clear = nodes.every(
            (m) =>
              m.id === n.id ||
              m.parent !== n.parent ||
              !meets(g, box(m)),
          );
          if (inside && clear) {
            const i = nodes.indexOf(n);
            const next = { ...grown };
            nodes[i] = next;
            by.set(n.id, next);
            frames[frames.indexOf(n)] = next;
          }
        }
      }
    }
  // cards stacked in one column of one holder share the
  // widest one's width: a column reads as one column
  const columns = new Map<string, FlowNode[]>();
  for (const n of nodes) {
    if (
      n.group ||
      n.bare ||
      n.width !== undefined
    )
      continue;
    const k = `${n.parent ?? ""}\u0000${Math.round(
      n.position.x,
    )}`;
    columns.set(k, [
      ...(columns.get(k) ?? []),
      n,
    ]);
  }
  for (const column of columns.values()) {
    if (column.length < 2) continue;
    const most = Math.max(
      ...column.map((n) => nodeSize(n).width),
    );
    const grown = column.map((n) => ({
      ...n,
      width: most,
    }));
    const fits = grown.every((g) => {
      const b = box(g);
      const holder =
        g.parent === undefined
          ? undefined
          : by.get(g.parent);
      const h =
        holder === undefined
          ? undefined
          : box(holder);
      return (
        (h === undefined ||
          (b.left >= h.left + pad - 0.5 &&
            b.right <= h.right - pad + 0.5)) &&
        nodes.every(
          (m) =>
            m.id === g.id ||
            m.parent !== g.parent ||
            column.some((c) => c.id === m.id) ||
            !meets(b, box(m)),
        )
      );
    });
    if (!fits) continue;
    for (const g of grown) {
      const i = nodes.findIndex(
        (m) => m.id === g.id,
      );
      nodes[i] = g;
      by.set(g.id, g);
    }
  }
  return nodes;
};
