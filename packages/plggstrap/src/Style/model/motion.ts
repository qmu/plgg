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
 * - `ease`   — the one curve: fast start, eased out, so a
 *   press answers at once and still does not jump.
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
  | "ease";

export const motions: ReadonlyArray<Motion> = [
  "quick",
  "arrive",
  "leave",
  "swap",
  "ease",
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
