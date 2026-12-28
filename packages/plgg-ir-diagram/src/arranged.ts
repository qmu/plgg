import { arrange } from "plgg-flow/compound";
import {
  specFlow,
  type Spec,
} from "plgg-flow/dsl";
import {
  reflow,
  type Edge,
  type Flow,
  type Graph,
} from "plgg-flow";

/**
 * The drawing rule of a document's diagram: a sheet that
 * places none of its nodes is placed by what it says.
 * `in` is containment, an edge marked `rel=sub` makes its
 * target the servant of its source (drawn beside it, out of
 * the main line), every other edge is flow or parenthood.
 * The arrangement is chosen for the width it is read at.
 */
const servant = (e: Edge) =>
  e.data?.["rel"] === "sub";

export const arrangeable = (spec: Spec) =>
  !spec.layout &&
  !spec.pinned?.length &&
  // `at` places a node; unplaced ones stand at the origin
  spec.graph.nodes.every(
    (n) =>
      n.position.x === 0 &&
      n.position.y === 0 &&
      n.position.z === 0,
  ) &&
  !spec.axes &&
  !spec.chart &&
  spec.graph.nodes.length > 1;

/**
 * The board keeps 48 on each side of what it shows, on top
 * of the 24 the arrangement keeps: the arrangement is made
 * for what is left, so it is drawn at full size.
 */
const room = (width: number) => width - 48;

export const arrangeSpec = (
  spec: Spec,
  width: number,
): Spec => {
  if (!arrangeable(spec)) return spec;
  const placed = arrange(spec.graph, {
    width: room(width),
    attached: servant,
  });
  return {
    ...spec,
    graph: placed.graph,
    pinned: placed.graph.nodes.map((n) => n.id),
  };
};

/** A fan can change sides or shorten its leads while the
 * surrounding layers keep the same directions. */
export const placementKey = (graph: Graph) =>
  JSON.stringify([
    graph.nodes.map((n) => [
      n.position,
      n.width,
      n.height,
    ]),
    graph.edges.map((e) => [
      e.via,
      e.path,
      e.waypoints,
      e.sourceHandle,
      e.targetHandle,
    ]),
  ]);

/** The sheet as a document shows it `width` px wide: one
 * still too wide to read there is placed in a column. */
export const readFlow = (
  spec: Spec,
  width: number,
): Flow =>
  reflow(width)(
    specFlow(arrangeSpec(spec, width)),
  );

export const arrangementKey = (
  spec: Spec,
  width: number,
) =>
  // rooms and charts keep one geometry at every width
  spec.axes ||
  spec.chart ||
  spec.layout?.layerAxis
    ? ""
    : placementKey(readFlow(spec, width));
