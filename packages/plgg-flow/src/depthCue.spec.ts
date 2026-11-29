import { test, check, toBe } from "plgg-test";
import { project, frontCamera } from "plgg-board";
import {
  depthCue,
  depthInk,
  facet,
  anchorOf,
  facetFill,
} from "plgg-flow/depthCue";
import { roomViews } from "plgg-flow/roomCamera";

const at = (yaw: number, pitch: number) => ({
  ...frontCamera({ x: 0, y: 0 }),
  yaw,
  pitch,
});
test("the front views carry no depth cue and the 立体 view the whole", () =>
  check(
    [
      depthCue(at(0, 0)),
      ...roomViews.map(([, yaw, pitch]) =>
        depthCue(at(yaw, pitch)) > 0.99
          ? "whole"
          : depthCue(at(yaw, pitch)),
      ),
    ].join(),
    toBe("0,0,whole,whole,whole"),
  ));
test("nearer strokes are heavier and stronger, farther lighter but legible", () => {
  const ink = depthInk(1, -100, 100);
  const near = ink(100),
    far = ink(-100);
  return check(
    [
      near.width,
      near.opacity,
      far.width,
      far.opacity,
    ].join(),
    toBe("1.4,1,0.7,0.5"),
  );
});
test("without a cue every stroke is plain", () =>
  check(
    JSON.stringify(depthInk(0, -100, 100)(-100)),
    toBe('{"width":1,"opacity":1}'),
  ));
test("a painted face is named by the way it faces", () =>
  check(
    [
      facet({ x: 0, y: -1, z: 0 }),
      facet({ x: 0, y: 1, z: 0 }),
      facet({ x: 0, y: 0, z: 1 }),
      facet({ x: 0, y: 0, z: -1 }),
      facet({ x: -1, y: 0, z: 0 }),
    ].join(),
    toBe("top,bottom,front,back,side"),
  ));
test("a node's anchor drops from its back face to its footprint on the ground", () => {
  const a = anchorOf(
    project(frontCamera({ x: 0, y: 0 })),
    -190,
  )(
    { x: 10, y: 20, z: 50 },
    { width: 40, height: 20 },
    8,
  );
  return check(
    JSON.stringify([
      a.footprint.map((p) => [p.x, p.y, p.z]),
      a.drop.map((p) => p.z),
    ]),
    toBe(
      "[[[-10,10,-190],[30,10,-190],[30,30,-190],[-10,30,-190]],[42,-190]]",
    ),
  );
});
test("a turned box tones its faces from the theme, the front left plain", () =>
  check(
    [
      facetFill("front"),
      facetFill("top").includes("var(--paper)"),
      facetFill("side").includes("var(--ink)"),
      facetFill("side").includes("#"),
    ].join(),
    toBe(",true,true,false"),
  ));
