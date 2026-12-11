import { type SoftStr } from "plgg";

/**
 * The parts the kit sheet can be narrowed to. Each one owns
 * rules in both halves of the sheet (its structure in
 * `systemCss`, its dress in `appearanceCss`); a sheet built
 * for some parts keeps their rules, drops the others', and
 * always keeps the rules no part owns (the shell, the nav,
 * the document). Built for every part, the sheet is the
 * whole kit, rule for rule in the same order.
 */
export const kitParts = [
  "button",
  "form",
  "property",
  "switch",
  "dialog",
  "toast",
  "accordion",
  "alert",
  "avatar",
  "badge",
  "calendar",
  "card",
  "checks",
  "cluster",
  "code",
  "desc",
  "divider",
  "drawer",
  "empty",
  "example",
  "icon",
  "items",
  "actionList",
  "conversation",
  "graph",
  "embed",
  "workbench",
  "menu",
  "pager",
  "popover",
  "preview",
  "progress",
  "radios",
  "range",
  "rows",
  "search",
  "segmented",
  "skeleton",
  "sort",
  "spinner",
  "split",
  "splitter",
  "status",
  "steps",
  "swatches",
  "tabs",
  "table",
  "tag",
  "tip",
  "toolbar",
  "trail",
  "themeToggle",
  "languageMenu",
  "connectorMenu",
  "headingAnchor",
  "docPager",
  "hero",
] as const;

/** One part of the kit sheet (see {@link kitParts}). */
export type KitPart = (typeof kitParts)[number];

/**
 * Join the rows of a sheet whose part is chosen; a row with
 * no part (`""`) is always kept. Rows keep their order.
 */
export const pickRows = (
  rows: ReadonlyArray<
    readonly [KitPart | "", SoftStr]
  >,
  only: ReadonlyArray<KitPart>,
): SoftStr =>
  rows
    .filter(
      ([part]) =>
        part === "" || only.includes(part),
    )
    .map(([, css]) => css)
    .join("");
