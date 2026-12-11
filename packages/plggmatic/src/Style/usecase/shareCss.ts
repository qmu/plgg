import { type SoftStr } from "plgg";
import { type Theme } from "plggmatic/Style/model/theme";

/**
 * One step of a strip's capacity: from `min` up, the
 * window holds `columns` document columns side by side.
 */
export type ShareStep = Readonly<{
  min: SoftStr;
  columns: number;
}>;

/**
 * How many document columns a window holds at once. Below
 * the first step it holds one. Listed narrowest first.
 */
export type ShareOptions = Readonly<{
  steps: ReadonlyArray<ShareStep>;
}>;

/**
 * Two columns from 960px, three from 1760px. A laptop's
 * full-screen browser (about 1470-1730px) keeps two
 * readable columns (about 600px or more each) instead of
 * three narrow ones; a large display shows three.
 */
export const shareOptions: ShareOptions = {
  steps: [
    { min: "960px", columns: 2 },
    { min: "1760px", columns: 3 },
  ],
};

/**
 * The SHARED STRIP as a declared framework capability: the
 * open document columns divide the room between them, up
 * to what the window can hold.
 *
 * The room is the strip's own width less whatever is
 * pinned over it (a sticky sidebar), which the host
 * publishes as `--<p>-share-inset`. The capacity `n` is
 * the window's, from {@link ShareOptions.steps}. Each
 * column's basis is one `n`-th of the room and it may
 * grow but never shrink, so:
 *
 * - one column alone fills the room;
 * - `n` columns stand exactly side by side;
 * - a column past `n` does not squeeze the others — the
 *   strip scrolls, a column at a time.
 *
 * The theme's `column-gap` metric (`--<p>-column-gap`,
 * 0px by default) stands between columns and around the
 * strip. It is taken out of the room before
 * dividing, so `n` columns and their gaps fit exactly and
 * the last shown column keeps its margin; a column
 * scrolled to the start keeps the gap before it.
 *
 * A column marked `.<p>-span-2` takes two columns' worth
 * (never more than the room): a page that is one large
 * figure wants the width two pages of prose would share.
 *
 * Applies to the columns (`[data-<p>-column]`) of a strip
 * carrying `.<p>-share`. Escape-safe (no `<`, `>`, `&`).
 */
export const shareCss =
  (theme: Theme) =>
  (opts: ShareOptions): SoftStr => {
    const p = theme.prefix;
    const n = `--${p}-share-n`;
    const room = `(100% - var(--${p}-share-inset,0px))`;
    const g = `--${p}-column-gap`;
    const col = `.${p}-share [data-${p}-column]`;
    const share = `((${room} - var(${g},0px) * (var(${n}) - 1)) / var(${n}))`;
    return (
      `.${p}-share{${n}:1;}` +
      opts.steps
        .map(
          (step: ShareStep): SoftStr =>
            `@media (min-width:${step.min}){.${p}-share{${n}:${step.columns};}}`,
        )
        .join("") +
      `${col}{flex:1 0 calc${share};width:auto;min-width:0;}` +
      `${col}.${p}-span-2{flex-basis:min(${room},calc(${share} * 2 + var(${g},0px)));}`
    );
  };

/**
 * The visual half of the shared strip: the theme's
 * `column-gap` stands between the columns and around the
 * strip, and a column scrolled to the start keeps it
 * before it. {@link shareCss} already takes the gaps out
 * of each column's share, so the shown columns fit.
 * A strip that also carries `.<p>-share-cards` sets its
 * columns as framed, rounded cards on the tinted ground.
 */
export const shareAppearanceCss = (
  theme: Theme,
): SoftStr => {
  const p = theme.prefix;
  const g = `var(--${p}-column-gap,0px)`;
  return (
    `.${p}-share{gap:${g};padding:${g};box-sizing:border-box;}` +
    `.${p}-share [data-${p}-column]{scroll-margin-inline-start:${g};}` +
    `.${p}-share.${p}-share-cards{background:var(--${p}-surface-2);}` +
    `.${p}-share-cards [data-${p}-column]{border:1px solid var(--${p}-border);border-radius:var(--${p}-radius);overflow:hidden;background:var(--${p}-surface);}`
  );
};
