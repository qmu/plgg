import { test, check, toBe } from "plgg-test";
import { arrange } from "plgg-flow/compound";
import { nodeSize } from "plgg-flow/nodeSize";
import type {
  FlowNode,
  Graph,
} from "plgg-flow/model";

const node = (
  id: string,
  parent?: string,
): FlowNode => ({
  id,
  label: id,
  position: { x: 0, y: 0, z: 0 },
  ...(parent !== undefined && { parent }),
});

const box = (n: FlowNode) => {
  const s = nodeSize(n);
  return {
    left: n.position.x - s.width / 2,
    right: n.position.x + s.width / 2,
    top: n.position.y - s.height / 2,
    bottom: n.position.y + s.height / 2,
  };
};

const nested: Graph = {
  nodes: [
    node("cloud"),
    node("region", "cloud"),
    node("lb", "region"),
    node("web1", "region"),
    node("web2", "region"),
    node("backup", "cloud"),
  ],
  edges: [
    { source: "lb", target: "web1" },
    { source: "lb", target: "web2" },
    { source: "web1", target: "backup" },
  ],
};

test("a member lies inside every container above it", () => {
  const placed = arrange(nested).graph.nodes;
  const by = new Map(
    placed.map((n) => [n.id, n]),
  );
  let ok = true;
  for (const n of placed) {
    let p = n.parent;
    while (p !== undefined) {
      const outer = box(by.get(p)!),
        inner = box(n);
      ok &&=
        inner.left >= outer.left &&
        inner.right <= outer.right &&
        inner.top >= outer.top &&
        inner.bottom <= outer.bottom;
      p = by.get(p)!.parent;
    }
  }
  return check(ok, toBe(true));
});

test("siblings do not overlap", () => {
  const placed = arrange(nested).graph.nodes;
  let ok = true;
  for (const a of placed)
    for (const b of placed) {
      if (a === b || a.parent !== b.parent)
        continue;
      const p = box(a),
        q = box(b);
      ok &&=
        p.right <= q.left ||
        q.right <= p.left ||
        p.bottom <= q.top ||
        q.bottom <= p.top;
    }
  return check(ok, toBe(true));
});

test("an attached node sits beside its source, the line stays straight", () => {
  const g: Graph = {
    nodes: ["app", "db", "replica", "report"].map(
      (id) => node(id),
    ),
    edges: [
      { source: "app", target: "db" },
      { source: "db", target: "report" },
      {
        source: "db",
        target: "replica",
        data: { rel: "sub" },
      },
    ],
  };
  const placed = arrange(g, {
    attached: (e) => e.data?.["rel"] === "sub",
  }).graph.nodes;
  const at = (id: string) =>
    placed.find((n) => n.id === id)!.position;
  // the main line app → db → report is straight
  const horizontal =
    at("app").y === at("report").y;
  const straight = horizontal
    ? at("db").y === at("app").y
    : at("db").x === at("app").x;
  // the servant shares the master's layer
  return check(
    straight &&
      (horizontal
        ? Math.abs(at("replica").x - at("db").x) <
          Math.abs(at("report").x - at("db").x)
        : Math.abs(at("replica").y - at("db").y) <
          Math.abs(at("report").y - at("db").y)),
    toBe(true),
  );
});

test("the order nodes are written in does not matter", () => {
  const a = arrange(nested).graph.nodes;
  const b = arrange({
    ...nested,
    nodes: nested.nodes.slice().reverse(),
  }).graph.nodes;
  return check(
    a.every(
      (n) =>
        JSON.stringify(
          b.find((m) => m.id === n.id)!.position,
        ) === JSON.stringify(n.position),
    ),
    toBe(true),
  );
});

test("a narrow column gets an arrangement no wider than it needs", () => {
  const chain: Graph = {
    nodes: ["a", "b", "c", "d", "e", "f"].map(
      (id) => node(`step-${id}`),
    ),
    edges: ["a", "b", "c", "d", "e"].map(
      (id, i) => ({
        source: `step-${id}`,
        target: `step-${"bcdef"[i]}`,
      }),
    ),
  };
  const width = (w: number) => {
    const xs = arrange(chain, {
      width: w,
    }).graph.nodes.map((n) => n.position.x);
    return Math.max(...xs) - Math.min(...xs);
  };
  return check(
    width(360) < width(1400),
    toBe(true),
  );
});

// many shapes, many widths: the arrangement never
// overlaps boxes, never lets a member out of its
// container, and does not depend on writing order
const random = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const shapes = Array.from(
  { length: 120 },
  (_, k) => {
    const r = random(k + 1);
    const n = 3 + Math.floor(r() * 14);
    const ids = Array.from(
      { length: n },
      (_, i) => `n${i}`,
    );
    const containers = ids.filter(
      () => r() < 0.15,
    );
    const nodes = ids.map((id, i) => {
      const holder =
        containers.length && r() < 0.4
          ? containers[
              Math.floor(r() * containers.length)
            ]
          : undefined;
      // a container holds only later nodes: no cycles of
      // containment
      return node(
        id,
        holder !== undefined &&
          holder !== id &&
          Number(holder.slice(1)) < i
          ? holder
          : undefined,
      );
    });
    const edges = Array.from(
      { length: Math.floor(r() * n * 1.5) },
      () => {
        const a = ids[Math.floor(r() * n)]!,
          b = ids[Math.floor(r() * n)]!;
        return r() < 0.15
          ? {
              source: a,
              target: b,
              data: { rel: "sub" },
            }
          : { source: a, target: b };
      },
    ).filter((e) => e.source !== e.target);
    return { nodes, edges };
  },
);
const widths = [320, 390, 576, 736, 1200];
const attached = (e: { data?: unknown }) =>
  typeof e.data === "object" &&
  e.data !== null &&
  "rel" in e.data &&
  e.data.rel === "sub";

test("random shapes at every width: no two leaf boxes overlap", () => {
  let ok = true;
  for (const g of shapes)
    for (const width of widths) {
      const placed = arrange(g, {
        width,
        attached,
      }).graph.nodes;
      const leaves = placed.filter(
        (n) => !n.group,
      );
      for (const a of leaves)
        for (const b of leaves) {
          if (a.id >= b.id) continue;
          const p = box(a),
            q = box(b);
          ok &&=
            p.right <= q.left + 0.5 ||
            q.right <= p.left + 0.5 ||
            p.bottom <= q.top + 0.5 ||
            q.bottom <= p.top + 0.5;
        }
    }
  return check(ok, toBe(true));
});

test("random shapes at every width: members stay inside their containers", () => {
  let ok = true;
  for (const g of shapes)
    for (const width of widths) {
      const placed = arrange(g, {
        width,
        attached,
      }).graph.nodes;
      const by = new Map(
        placed.map((n) => [n.id, n]),
      );
      for (const n of placed) {
        if (n.parent === undefined) continue;
        const o = box(by.get(n.parent)!),
          i = box(n);
        ok &&=
          i.left >= o.left - 0.5 &&
          i.right <= o.right + 0.5 &&
          i.top >= o.top - 0.5 &&
          i.bottom <= o.bottom + 0.5;
      }
    }
  return check(ok, toBe(true));
});

test("random shapes at every width: writing order does not matter", () => {
  let ok = true;
  for (const g of shapes)
    for (const width of widths) {
      const a = arrange(g, { width, attached })
        .graph.nodes;
      const b = arrange(
        {
          nodes: g.nodes.slice().reverse(),
          edges: g.edges.slice().reverse(),
        },
        { width, attached },
      ).graph.nodes;
      for (const n of a)
        ok &&=
          JSON.stringify(
            b.find((m) => m.id === n.id)!
              .position,
          ) === JSON.stringify(n.position);
    }
  return check(ok, toBe(true));
});

test("a wired master keeps its helpers in one column when the fan is wider than the page", () => {
  const graph: Graph = {
    nodes: [
      "app",
      "main",
      "first",
      "second",
      "third",
      "sink",
    ].map((id) => ({
      ...node(id),
      width: id === "main" ? 144 : 160,
    })),
    edges: [
      { source: "app", target: "main" },
      { source: "main", target: "sink" },
      ...["first", "second", "third"].map(
        (target) => ({
          source: "main",
          target,
          data: { rel: "sub" },
        }),
      ),
    ],
  };
  const { nodes } = arrange(graph, {
    width: 300,
    attached,
  }).graph;
  const boxes = nodes.map(box);
  return check(
    Math.max(...boxes.map((b) => b.right)) -
      Math.min(...boxes.map((b) => b.left)) <=
      345,
    toBe(true),
  );
});
