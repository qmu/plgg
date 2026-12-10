import { arrange } from "plgg-flow/compound";
import type { Spec } from "plgg-flow/dsl";
import type { Edge } from "plgg-flow";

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

export const arrangeSpec = (
  spec: Spec,
  width: number,
): Spec => {
  if (!arrangeable(spec)) return spec;
  const placed = arrange(spec.graph, {
    width,
    attached: servant,
  });
  return {
    ...spec,
    graph: placed.graph,
    pinned: placed.graph.nodes.map((n) => n.id),
  };
};

/** Which arrangement a width gets: equal keys draw alike. */
export const arrangementKey = (
  spec: Spec,
  width: number,
) =>
  arrangeable(spec)
    ? arrange(spec.graph, {
        width,
        attached: servant,
      }).ways
    : "";
