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
