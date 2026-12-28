import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import { project } from "plgg-board";
import {
  createFlow,
  fitFlow,
  fitWidth,
  frameOf,
  nodeSize,
  type Flow,
} from "plgg-flow/index";
import { labelWidth } from "plgg-flow/nodeSize";
import { wireGraph } from "plgg-flow/wiring";
import {
  parseSpec,
  specFlow,
} from "plgg-flow/dsl";

const card = (
  id: string,
  x: number,
  y: number,
  width: number,
) => ({
  id,
  label: "入力アイコンを共通化し右端に並べる",
  width,
  height: 64,
  position: { x, y, z: 0 },
});
// one card, a fork of two, and the card they meet in
const diamond = createFlow({
  nodes: [
    card("a", 0, 0, 580),
    card("b", -148, 120, 280),
    card("c", 148, 120, 280),
    card("d", 0, 240, 580),
  ],
  edges: [
    { source: "a", target: "b" },
    { source: "a", target: "c" },
    { source: "b", target: "d" },
    { source: "c", target: "d" },
  ],
});
const boxes = (flow: Flow) =>
  flow.nodes.map((n) => {
    const at = project(flow.camera)(n.position),
      size = nodeSize(n),
      w = (size.width * flow.camera.scale) / 2,
      h = (size.height * flow.camera.scale) / 2;
    return {
      id: n.id,
      left: at.x - w,
      right: at.x + w,
      top: at.y - h,
      bottom: at.y + h,
    };
  });
const wires = (flow: Flow) =>
  wireGraph(flow).map((w) => ({
    edge: w.edge,
    points: w.points.map(project(flow.camera)),
  }));
/** Every card and wire lies inside the frame. */
const whole = (flow: Flow) => {
  const frame = frameOf(flow);
  return (
    boxes(flow).every(
      (b) =>
        b.left >= 0 &&
        b.right <= frame.x &&
        b.top >= 0 &&
        b.bottom <= frame.y,
    ) &&
    wires(flow).every((w) =>
      w.points.every(
        (p) =>
          p.x >= 0 &&
          p.x <= frame.x &&
          p.y >= 0 &&
          p.y <= frame.y,
      ),
    )
  );
};
/** No two cards meet and no wire runs behind a card. */
const clear = (flow: Flow) => {
  const cards = boxes(flow);
  return (
    cards.every((a, i) =>
      cards.every(
        (b, j) =>
          i >= j ||
          a.right <= b.left ||
          b.right <= a.left ||
          a.bottom <= b.top ||
          b.bottom <= a.top,
      ),
    ) &&
    wires(flow).every((w) =>
      w.points.every((p) =>
        cards.every(
          (b) =>
            p.x <= b.left + 0.5 ||
            p.x >= b.right - 0.5 ||
            p.y <= b.top + 0.5 ||
            p.y >= b.bottom - 0.5,
        ),
      ),
    )
  );
};
const near = (a: number, b: number) =>
  Math.abs(a - b) < 0.5;
/** Wires leave a card's lower edge and end on the
 * upper edge of the card they lead to. */
const joined = (flow: Flow) => {
  const at = new Map(
    boxes(flow).map((b) => [b.id, b]),
  );
  return wires(flow).every((w) => {
    const s = at.get(w.edge.source),
      t = at.get(w.edge.target),
      a = w.points[0],
      b = w.points[w.points.length - 1];
    return (
      !!s &&
      !!t &&
      !!a &&
      !!b &&
      near(a.y, s.bottom) &&
      near(a.x, (s.left + s.right) / 2) &&
      near(b.y, t.top) &&
      near(b.x, (t.left + t.right) / 2)
    );
  });
};

test("fitting never crops a diagram wider than its frame", () => {
  const flow = fitFlow({
    ...diamond,
    frame: { x: 326, y: 324 },
  });
  return all([
    check(whole(flow), toBe(true)),
    check(flow.camera.scale < 1, toBe(true)),
  ]);
});

for (const width of [240, 280, 326, 390])
  test(`a fork and its merge stand whole and full size in ${width}`, () => {
    const flow = fitWidth(width)(diamond);
    return all([
      check(frameOf(flow).x, toBe(width)),
      check(flow.camera.scale, toBe(1)),
      check(whole(flow), toBe(true)),
      check(clear(flow), toBe(true)),
      check(joined(flow), toBe(true)),
    ]);
  });

test("a wider frame gives the written placement back", () => {
  const phone = fitWidth(326)(diamond),
    desk = fitWidth(736)(diamond);
  return all([
    check(
      phone.nodes === diamond.nodes,
      toBe(false),
    ),
    check(
      desk.nodes === diamond.nodes,
      toBe(true),
    ),
    check(whole(desk), toBe(true)),
  ]);
});

test("a narrowed card breaks its label and keeps every letter", () => {
  const flow = fitWidth(326)(diamond);
  return check(
    flow.nodes.every(
      (n, i) =>
        n.label.includes("\n") &&
        n.label.replaceAll("\n", "") ===
          diamond.nodes[i]?.label,
    ),
    toBe(true),
  );
});

test("a sideways sheet with a cycle and skipped ranks runs down a phone", () => {
  const spec = parseSpec(
    [
      "layout layered right",
      "receive -> review",
      "review -> approve",
      "review -> reject",
      "reject -> receive",
      "approve -> notify",
      "approve -> record",
      "receive -> record",
      "notify -> done",
      "record -> done",
      "done -> done",
    ].join("\n"),
  );
  if (spec.__tag === "Err")
    return check(spec.content, toBe(""));
  const flow = fitWidth(326)(
    specFlow(spec.content),
  );
  return all([
    check(flow.camera.scale, toBe(1)),
    check(flow.edges.length, toBe(10)),
    check(whole(flow), toBe(true)),
    check(clear(flow), toBe(true)),
    check(joined(flow), toBe(true)),
  ]);
});

test("a sheet with groups fits a phone inside its frames", () => {
  const spec = parseSpec(
    [
      "layout layered right",
      'node g label "base" group',
      "node web in g",
      "node db in g",
      "client -> web",
      "web -> db",
      "db -> backup",
      "backup -> archive",
    ].join("\n"),
  );
  if (spec.__tag === "Err")
    return check(spec.content, toBe(""));
  const flow = fitWidth(326)(
    specFlow(spec.content),
  );
  return all([
    check(flow.camera.scale >= 0.8, toBe(true)),
    check(whole(flow), toBe(true)),
  ]);
});

test("labels stand in the gaps, clear of cards and of each other", () => {
  const spec = parseSpec(
    [
      "layout layered right",
      'receive -> review "submitted"',
      'review -> approve "ok"',
      'review -> reject "incomplete form"',
      'reject -> receive "fix"',
      "approve -> notify",
      "approve -> record",
      'receive -> record "raw copy"',
      "notify -> done",
      "record -> done",
    ].join("\n"),
  );
  if (spec.__tag === "Err")
    return check(spec.content, toBe(""));
  const flow = fitWidth(326)(
    specFlow(spec.content),
  );
  const labels = flow.edges.flatMap((e) => {
    if (!e.label || !e.labelAt) return [];
    const at = project(flow.camera)({
        ...e.labelAt,
        z: 0,
      }),
      half = labelWidth(e.label) / 2 + 6;
    return [
      {
        left: at.x - half,
        right: at.x + half,
        top: at.y - 11,
        bottom: at.y + 11,
      },
    ];
  });
  const solid = [...labels, ...boxes(flow)];
  return all([
    check(labels.length, toBe(5)),
    check(
      labels.every((a) =>
        solid.every(
          (b) =>
            a === b ||
            a.right <= b.left ||
            b.right <= a.left ||
            a.bottom <= b.top ||
            b.bottom <= a.top,
        ),
      ),
      toBe(true),
    ),
    check(
      labels.every(
        (l) => l.left >= 0 && l.right <= 326,
      ),
      toBe(true),
    ),
  ]);
});
