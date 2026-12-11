import { type SoftStr } from "plgg";
import { type Theme } from "plggstrap/Style/model/theme";
import { motionVar } from "plggstrap/Style/model/motion";

/**
 * The controls a hand acts on: every button, toggle,
 * summary and option the kit draws. Each answers the
 * pointer the same way, so one grammar is learnt once.
 */
const controlHooks: ReadonlyArray<SoftStr> = [
  "btn",
  "icon-btn",
  "segment",
  "tool",
  "tab",
  "pager-item",
  "menu-item",
  "calendar-day",
  "tag-remove",
  "theme-toggle",
  "lang-toggle",
  "lang-option",
  "connector-toggle",
  "connector-copy",
  "sidebar-toggle",
  "shell-fold",
  "toast-close",
  "doc-close",
];

/** Summaries that open a surface below them. */
const triggerHooks: ReadonlyArray<SoftStr> = [
  "menu-button",
  "popover",
  "doc-actions",
];

/**
 * The surfaces a trigger lets down: each arrives from
 * its trigger, so the eye follows where it came from.
 */
const surfaceHooks: ReadonlyArray<SoftStr> = [
  "menu-list",
  "popover-body",
  "lang-list",
  "connector-panel",
];

/**
 * Micro-interactions shared by every part, read from
 * the appearance's motion so a site's motion settings
 * reach them all:
 *
 * - hover and focus tint fades in, never snaps;
 * - a press sinks the control a little, quickly, so the
 *   hand knows it registered; release eases back;
 * - a menu, popover or panel arrives from its trigger —
 *   a short fade with a few pixels of travel toward the
 *   way it opens — and the disclosure body of an
 *   accordion fades in where it opens;
 * - a dialog settles in place; a toast rises from the
 *   corner it stacks in;
 * - the pager's chevrons lean toward the way they lead.
 *
 * Travel stays at a few pixels and every duration at the
 * quick or swap step, so nothing waits on an animation.
 * Under `prefers-reduced-motion` every movement stops;
 * the colour fades stay, since they carry state, not
 * motion.
 */
export const interactionCss = (
  theme: Theme,
): SoftStr => {
  const p = theme.prefix;
  const mv = motionVar(p);
  const m = {
    quick: mv("quick"),
    swap: mv("swap"),
    arrive: mv("arrive"),
    ease: mv("ease"),
    fade: mv("fade"),
  };
  const cls = (name: SoftStr): SoftStr =>
    `.${p}-${name}`;
  const controls = [
    ...controlHooks.map(cls),
    ...triggerHooks.map(
      (h) => `${cls(h)} summary`,
    ),
    `${cls("accordion-item")} summary`,
  ].join(",");
  const surfaces = [
    ...surfaceHooks.map(cls),
    `${cls("doc-actions")} div`,
  ].join(",");
  const sinks = `:is(${controls})`;
  const lands = `:is(${surfaces})`;
  const fade = `${m.quick} ${m.fade}`;
  return [
    `${sinks}{transition-property:background-color,color,border-color,box-shadow,opacity,scale;transition-duration:${m.quick};transition-timing-function:${m.fade}}`,
    `${sinks}:active{scale:.94;transition-duration:.06s}`,
    `:is(${cls("btn")},${cls("segment")},${cls("tool")},${cls("tab")},${cls("menu-item")},${cls("lang-option")},${cls("menu-button")} summary,${cls("popover")} summary,${cls("accordion-item")} summary):active{scale:.98}`,
    `${sinks}:disabled{scale:none}`,
    `@keyframes ${p}-land{from{opacity:0;translate:0 -4px;scale:.98}}`,
    `@keyframes ${p}-land-up{from{opacity:0;translate:0 4px;scale:.98}}`,
    `@keyframes ${p}-reveal{from{opacity:0;translate:0 -2px}}`,
    `@keyframes ${p}-settle{from{opacity:0;scale:.97}}`,
    `@keyframes ${p}-rise{from{opacity:0;translate:0 8px}}`,
    `${lands}{transform-origin:top right;animation:${p}-land ${m.swap} ${m.ease}}`,
    `[data-opens="up"] ${lands}{transform-origin:bottom left;animation-name:${p}-land-up}`,
    `${cls("accordion-item")}[open] ${cls("accordion-body")}{animation:${p}-reveal ${m.swap} ${m.ease}}`,
    `${cls("dialog")}{animation:${p}-settle ${m.swap} ${m.ease}}`,
    `${cls("toast")}{animation:${p}-rise ${m.arrive} ${m.ease}}`,
    `${cls("docpager-link")}::before,${cls("docpager-link")}::after{transition:translate ${fade}}`,
    `${cls("docpager-link")}[data-dir="prev"]:hover::before{translate:-2px 0}`,
    `${cls("docpager-link")}[data-dir="next"]:hover::after{translate:2px 0}`,
    `${cls("docpager-link")}{transition:color ${fade}}`,
    `@media (prefers-reduced-motion:reduce){${sinks}:active{scale:none}${lands},${cls("accordion-item")}[open] ${cls("accordion-body")},${cls("dialog")},${cls("toast")}{animation:none}${cls("docpager-link")}:hover::before,${cls("docpager-link")}:hover::after{translate:none}}`,
  ].join("");
};
