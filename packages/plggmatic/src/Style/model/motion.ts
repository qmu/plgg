import { type SoftStr } from "plgg";
import { type Theme } from "plggmatic/Style/model/theme";

/**
 * The appearance's motion, as custom properties: the
 * durations and the three curves an Appearance
 * names, published once on the root by `appearanceCss`
 * and read here by every part whose sheet does not hold
 * the appearance itself (the chrome, the sidebar, the
 * menus). Each falls back to the default appearance, so a
 * part rendered without the appearance sheet still moves
 * on a named curve, never on the browser's bare `ease`.
 */
export type Motion = Readonly<{
  quick: SoftStr;
  arrive: SoftStr;
  leave: SoftStr;
  swap: SoftStr;
  ease: SoftStr;
  fade: SoftStr;
  exit: SoftStr;
}>;

/**
 * The default motion — the monochrome appearance's — and
 * the fallback every `var()` read carries.
 */
export const defaultMotion: Motion = {
  quick: ".15s",
  arrive: ".34s",
  leave: ".26s",
  swap: ".18s",
  ease: "cubic-bezier(.2,.7,.2,1)",
  fade: "cubic-bezier(.25,.46,.45,.94)",
  exit: "cubic-bezier(.4,0,.6,1)",
};

const names = [
  "quick",
  "arrive",
  "leave",
  "swap",
  "ease",
  "fade",
  "exit",
] satisfies ReadonlyArray<keyof Motion>;

/** The custom property that carries one motion value. */
export const motionProp = (
  theme: Theme,
  name: keyof Motion,
): SoftStr => `--${theme.prefix}-motion-${name}`;

/** The motion values as `var()` reads with fallbacks. */
export const motionVar = (
  theme: Theme,
): Motion => {
  const read = (name: keyof Motion): SoftStr =>
    `var(${motionProp(theme, name)},${defaultMotion[name]})`;
  return {
    quick: read("quick"),
    arrive: read("arrive"),
    leave: read("leave"),
    swap: read("swap"),
    ease: read("ease"),
    fade: read("fade"),
    exit: read("exit"),
  };
};

/** The declarations that publish an appearance's motion. */
export const motionDeclarations = (
  theme: Theme,
  m: Motion,
): SoftStr =>
  names
    .map(
      (name) =>
        `${motionProp(theme, name)}:${m[name]}`,
    )
    .join(";");

/**
 * A state change in place: each property fades over the
 * quick duration on the fade curve.
 */
export const fadeOf =
  (m: Motion) =>
  (...props: ReadonlyArray<SoftStr>): SoftStr =>
    props
      .map((x) => `${x} ${m.quick} ${m.fade}`)
      .join(",");
