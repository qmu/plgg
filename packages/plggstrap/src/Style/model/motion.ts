import { type SoftStr } from "plgg";
import { cssPrefix } from "plggstrap/Meta/model/identity";

/**
 * The motion tokens every plggstrap transition reads, so
 * the whole kit moves at one pace:
 *
 * - `quick`  — a state change (hover, press, a chevron
 *   turning, a disclosure opening);
 * - `arrive` — something entering or sliding into place
 *   (a page, a column glide, the sidebar);
 * - `leave`  — something going away;
 * - `swap`   — content replaced in place;
 * - `ease`   — the curve for what moves in and settles:
 *   fast start, eased out, so a press answers at once
 *   and still does not jump;
 * - `fade`   — the curve for a state changing in place
 *   (a hover, a press, a colour), so nothing snaps;
 * - `exit`   — the curve for what leaves.
 *
 * Every transition names one of these curves, never the
 * browser's bare `ease` / `linear`.
 *
 * The {@link Appearance} in use publishes them as
 * `--<p>-motion-<name>` custom properties; parts that do
 * not take an appearance read those, falling back to
 * {@link motionDefaults}. Spinners and other loops are
 * not motion tokens.
 */
export type Motion =
  | "quick"
  | "arrive"
  | "leave"
  | "swap"
  | "ease"
  | "fade"
  | "exit";

export const motions: ReadonlyArray<Motion> = [
  "quick",
  "arrive",
  "leave",
  "swap",
  "ease",
  "fade",
  "exit",
];

/**
 * Brisk by default: 100ms for a state change, 200ms for
 * an arrival. Long, linear motion reads as sluggish.
 */
export const motionDefaults: Record<
  Motion,
  SoftStr
> = {
  quick: ".1s",
  arrive: ".2s",
  leave: ".16s",
  swap: ".12s",
  ease: "cubic-bezier(.2,.7,.2,1)",
  fade: "cubic-bezier(.25,.46,.45,.94)",
  exit: "cubic-bezier(.4,0,.6,1)",
};

/** `var(--<prefix>-motion-<m>, <default>)`. */
export const motionVar =
  (prefix: SoftStr = cssPrefix) =>
  (m: Motion): SoftStr =>
    `var(--${prefix}-motion-${m},${motionDefaults[m]})`;

/** A transition of `props`, each at the quick pace. */
export const quickTransition =
  (prefix: SoftStr = cssPrefix) =>
  (...props: ReadonlyArray<SoftStr>): SoftStr =>
    `transition:${props
      .map(
        (x) =>
          `${x} ${motionVar(prefix)("quick")} ${motionVar(prefix)("ease")}`,
      )
      .join(",")}`;

/**
 * The transition values of `props`, each fading at the
 * quick pace on the fade curve — a state change in place.
 */
export const fadeOf =
  (prefix: SoftStr = cssPrefix) =>
  (...props: ReadonlyArray<SoftStr>): SoftStr =>
    props
      .map(
        (x) =>
          `${x} ${motionVar(prefix)("quick")} ${motionVar(prefix)("fade")}`,
      )
      .join(",");

/** A transition of `props`, each fading at the quick pace. */
export const fadeTransition =
  (prefix: SoftStr = cssPrefix) =>
  (...props: ReadonlyArray<SoftStr>): SoftStr =>
    `transition:${fadeOf(prefix)(...props)}`;
