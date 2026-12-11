import { motionVar } from "plggmatic/Style/model/motion";
import { type SoftStr } from "plgg";

/**
 * How a document's text occupies space, decided once.
 *
 * Text is laid on a grid before anything is styled: the
 * body's line is the UNIT, and every vertical distance in
 * a document — the gap between paragraphs, the room
 * above a heading, a table row, the margin round a code
 * block — is a whole number of half units. Headings step
 * up a fixed ratio from the body and take line heights
 * that land back on the grid, so a page reads as one
 * rhythm instead of a pile of separately tuned margins.
 * The block of text has a measure (a line of about this
 * many full-width characters) and keeps one left edge on
 * every page.
 *
 * Every number the document CSS uses is derived here;
 * nothing downstream picks a pixel of its own.
 */
export type Typesetting = Readonly<{
  /** Body type size, in px. */
  size: number;
  /** Body line height as a multiple of the size; the
   * body's line is the grid unit. */
  leading: number;
  /** Line length of running text, in full-width
   * characters (em). */
  measure: number;
  /** Width of figures — code and tables — in em of the
   * body. Wider than the measure, so a line of code fits
   * while prose keeps a readable line. */
  wide: number;
  /** The step between heading sizes. */
  ratio: number;
  /** Code type size relative to the body. */
  codeScale: number;
}>;

/** The default: 15px on a 26px line, 38 characters
 * to a line of text and 46 for figures, headings a
 * seventh apart (after qmu.co.jp). */
export const defaultTypesetting: Typesetting = {
  size: 15,
  leading: 26 / 15,
  measure: 38,
  wide: 46,
  ratio: 1.14,
  codeScale: 0.875,
};

/** The grid unit: one body line, in px. */
export const unitOf = (t: Typesetting): number =>
  t.size * t.leading;

/** `n` half units, in px. */
export const halves =
  (t: Typesetting) =>
  (n: number): number =>
    (unitOf(t) / 2) * n;

/** The type size `steps` up the ratio from the body. */
export const stepSize =
  (t: Typesetting) =>
  (steps: number): number =>
    Math.round(t.size * t.ratio ** steps);

/**
 * The line height for a size: the smallest whole number
 * of half units that gives the size at least 1.25 lines
 * of air — tight enough for a heading, never off the
 * grid.
 */
export const gridLine =
  (t: Typesetting) =>
  (size: number): number =>
    halves(t)(
      Math.ceil((size * 1.25) / (unitOf(t) / 2)),
    );

const px = (n: number): SoftStr =>
  `${Math.round(n * 100) / 100}px`;

/** The colours and rules a document draws with. */
export type DocInk = Readonly<{
  text: SoftStr;
  muted: SoftStr;
  rule: SoftStr;
  hair: SoftStr;
  wash: SoftStr;
  surface: SoftStr;
  mono: SoftStr;
  radius: SoftStr;
}>;

/**
 * WHERE the document's text sits: sizes, line heights,
 * the gaps between blocks, the measure and the Japanese
 * setting (spacing between Japanese and Latin, trimmed
 * opening brackets, strict line breaking, proportional
 * kana in headings). Pure space — no colour, no rule, no
 * face — so it belongs to the system half; the
 * appearance dresses it with {@link typesetInkCss}.
 * `doc` is the document's selector.
 */
export const typesetCss = (
  doc: SoftStr,
  t: Typesetting,
): SoftStr => {
  const h = halves(t);
  const line = gridLine(t);
  const s1 = stepSize(t)(3);
  const s2 = stepSize(t)(2);
  const s3 = stepSize(t)(1);
  const code = t.size * t.codeScale;
  const codeLine = h(1) * 1.5;
  return [
    `${doc}{font-size:${px(t.size)};line-height:${px(unitOf(t))};` +
      `max-width:${t.wide}em;margin:0;` +
      `text-autospace:normal;text-spacing-trim:trim-start;` +
      `line-break:strict;overflow-wrap:anywhere;` +
      `font-kerning:normal}`,
    `${doc} :is(h1,h2,h3,h4){font-feature-settings:"palt";` +
      `word-break:auto-phrase;` +
      `scroll-margin-top:${px(h(2))}}`,
    `${doc} h1{font-size:${px(s1)};line-height:${px(line(s1))};` +
      `letter-spacing:.01em;margin:0 0 ${px(h(2))}}`,
    `${doc} h2{font-size:${px(s2)};line-height:${px(line(s2))};` +
      `letter-spacing:.02em;` +
      `margin:${px(h(4))} 0 ${px(h(1))};padding-top:${px(h(2))}}`,
    `${doc} h3{font-size:${px(s3)};line-height:${px(line(s3))};` +
      `letter-spacing:.02em;margin:${px(h(3))} 0 ${px(h(1))}}`,
    `${doc} h4{font-size:${px(t.size)};line-height:${px(unitOf(t))};` +
      `margin:${px(h(2))} 0 0}`,
    `${doc} :is(p,ul,ol,blockquote,dl){max-width:${t.measure}em}`,
    `${doc} :is(h1,h2,h3,h4) + p{margin-top:0}`,
    // a heading straight under a heading belongs to it
    `${doc} :is(h2,h3) + :is(h3,h4){margin-top:${px(h(1))}}`,
    `${doc} p{margin:${px(h(1))} 0}`,
    `${doc} :is(ul,ol){margin:${px(h(1))} 0;padding-left:1.5em}`,
    `${doc} li{margin:0}`,
    `${doc} li + li{margin-top:${px(h(1) / 2)}}`,
    `${doc} blockquote{margin:${px(h(2))} 0;padding:0 0 0 1em}`,
    `${doc} blockquote p{margin:0}`,
    `${doc} code{font-size:${t.codeScale}em;padding:0 .2em;` +
      `margin:0;line-height:1}`,
    `${doc} pre{margin:${px(h(2))} 0;` +
      `padding:${px(h(1))} ${px(h(1) + 2)};` +
      `font-size:${px(code)};line-height:${px(codeLine)};` +
      `overflow-x:auto}`,
    `${doc} pre code{font-size:inherit;line-height:inherit;` +
      `padding:0;margin:0}`,
    // the copy button rides the block's top right corner,
    // where a short first line leaves room
    `${doc} pre{position:relative}`,
    `${doc}-code-copy{position:absolute;top:${px(h(1) / 2)};` +
      `right:${px(h(1) / 2)};width:${px(h(1) * 2)};` +
      `height:${px(h(1) * 2)};padding:0;display:grid;` +
      `place-items:center;font-size:${px(code)};` +
      `line-height:1;cursor:pointer;opacity:0}`,
    `${doc} pre:hover ${doc}-code-copy,` +
      `${doc}-code-copy:focus-visible,` +
      `${doc}-code-copy[data-copied]{opacity:1}`,
    `@media (hover:none){${doc}-code-copy{opacity:1}}`,
    `${doc} table{border-collapse:collapse;margin:${px(h(2))} 0;` +
      `line-height:${px(unitOf(t))};width:100%}`,
    `${doc} :is(th,td){text-align:left;vertical-align:top;` +
      `padding:${px(h(1) / 2)} 1em ${px(h(1) / 2)} 0}`,
    // a cell sizes to its words: no breaking inside a
    // word or a code span, so columns take what they need
    `${doc} :is(th,td){overflow-wrap:normal;` +
      `word-break:auto-phrase}`,
    `${doc} :is(th,td) code{white-space:nowrap}`,
    `${doc} hr{margin:${px(h(4))} 0}`,
    // a minor heading that names the figure under it is
    // its caption: tied to the figure, not floating free
    // (a section heading keeps its size)
    `${doc} h4:has(+ pre){font-size:${px(code)};` +
      `line-height:${px(h(1) * 2)};margin:${px(h(2))} 0 0}`,
    `${doc} h4 + pre{margin-top:${px(h(1) / 2)}}`,
    // the page's foot stands on the text's left edge
    `${doc}-foot{text-align:left;max-width:${t.wide}em;` +
      `margin-top:${px(h(4))}}`,
  ].join("\n");
};

/**
 * HOW the document's text looks on that grid: weights,
 * colours, rules, the code face and its wash. Sizes and
 * places are {@link typesetCss}'s.
 */
export const typesetInkCss = (
  doc: SoftStr,
  ink: DocInk,
): SoftStr =>
  [
    `${doc} :is(h1,h2,h3){font-weight:400;color:${ink.text}}`,
    `${doc} h2{border-top:${ink.hair}}`,
    `${doc} h4{font-weight:400;color:${ink.muted}}`,
    `${doc} strong{font-weight:400;color:${ink.text}}`,
    // kanji and kana have no italic: a slant only
    // distorts them, so Japanese emphasis is weight
    `:lang(ja) ${doc} em{font-style:normal;` +
      `font-weight:400}`,
    `${doc} blockquote{border-left:${ink.rule};color:${ink.muted}}`,
    `${doc} code{font-family:${ink.mono};` +
      `border-radius:${ink.radius};background:${ink.wash};` +
      // the wash alone sits too close to the page in
      // both schemes; a hairline sets the span apart
      `border:${ink.hair}}`,
    `${doc} pre{background:${ink.wash};border:${ink.rule};` +
      // a code block is softened a little even in a
      // square-cornered skin
      `border-radius:max(${ink.radius},6px)}`,
    `${doc} pre code{background:none;border:0}`,
    `${doc}-code-copy{font-family:inherit;color:${ink.muted};` +
      `background:${ink.wash};border:0;` +
      `border-radius:${ink.radius};` +
      `transition:opacity ${motionVar()("quick")} ${motionVar()("ease")}}`,
    `${doc}-code-copy:hover,${doc}-code-copy:focus-visible,` +
      `${doc}-code-copy[data-copied]{color:${ink.text};outline:0}`,
    `${doc} :is(th,td){border-bottom:${ink.hair}}`,
    `${doc} th{font-weight:400;border-bottom:${ink.rule}}`,
    `${doc} hr{border:0;border-top:${ink.hair}}`,
  ].join("\n");
