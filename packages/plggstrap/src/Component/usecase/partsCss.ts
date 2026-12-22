import { type SoftStr } from "plgg";
import {
  type KitPart,
  kitParts,
  pickRows,
} from "plggstrap/Meta/model/parts";

/**
 * THE BASIC PARTS, AS RULES — in the same two halves the
 * kit keeps everywhere: what a part IS (its structure,
 * which no skin changes) and how it is DRESSED (read from
 * the appearance). Escape-safe (no `<`, `>`, `&`).
 */

/** The structure of the basic parts. */
export const partsSystemCss = (
  p: SoftStr,
  overlay: SoftStr,
  only: ReadonlyArray<KitPart> = kitParts,
): SoftStr =>
  pickRows(
    [
      ["", "\n"],
      [
        "badge",
        `.${p}-badge{display:inline-flex;align-items:center;white-space:nowrap;vertical-align:middle}
`,
      ],
      [
        "tag",
        `.${p}-tag{display:inline-flex;align-items:center;white-space:nowrap;vertical-align:middle}
.${p}-tag-remove{flex:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
`,
      ],
      [
        "card",
        `.${p}-card{display:flex;flex-direction:column;min-width:0}
.${p}-card-foot{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap}
`,
      ],
      [
        "table",
        `.${p}-table-wrap{max-width:100%;overflow-x:auto}
.${p}-table{width:100%;border-collapse:collapse}
.${p}-table :is(th,td){text-align:left;white-space:nowrap}
.${p}-table .${p}-num{text-align:right;font-variant-numeric:tabular-nums}
`,
      ],
      [
        "desc",
        `.${p}-desc{display:grid;grid-template-columns:minmax(5.5rem,max-content) minmax(0,1fr);margin:0}
.${p}-desc dd{margin:0;min-width:0}
`,
      ],
      [
        "divider",
        `.${p}-divider{display:block;width:100%;height:0;margin:0}
`,
      ],
      [
        "avatar",
        `.${p}-avatar{display:inline-flex;align-items:center;justify-content:center;flex:none;width:2rem;height:2rem;overflow:hidden;vertical-align:middle}
`,
      ],
      [
        "code",
        `.${p}-code{margin:0;overflow-x:auto;white-space:pre}
.${p}-code-line{display:block;min-width:max-content}
`,
      ],
      [
        "empty",
        `.${p}-empty{display:flex;flex-direction:column;align-items:center;text-align:center}
.${p}-empty p{margin:0}
`,
      ],
      [
        "actionList",
        `.${p}-actions-list{list-style:none;margin:0}
.${p}-action{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:baseline;width:100%;min-width:0;text-align:start;cursor:pointer}
.${p}-action:disabled{cursor:not-allowed}
.${p}-action-title,.${p}-action-cell{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${p}-action-meta{justify-self:end;white-space:nowrap}
.${p}-action-note{grid-column:1 / -1;min-width:0;overflow-wrap:anywhere}
.${p}-action-cells{grid-template-columns:5em minmax(4em,auto) minmax(0,1fr) auto}
.${p}-action-cells .${p}-action-meta{grid-row:1;grid-column:-2}
`,
      ],
      [
        "conversation",
        `.${p}-transcript{flex:1 1 auto;min-height:0;overflow-x:clip;overflow-y:auto}
.${p}-exchange{display:flex;flex-direction:column}
.${p}-said{align-self:flex-end;max-width:85%;white-space:pre-wrap;overflow-wrap:anywhere}
.${p}-said-label,.${p}-reply-label{display:block}
.${p}-said-label{text-align:end}
.${p}-reply{position:relative;display:flex;flex-direction:column;min-width:0}
.${p}-reply[data-unit]{cursor:pointer}
.${p}-reply-part{position:relative;min-width:0;overflow-wrap:anywhere}
.${p}-reply-head,.${p}-reply-foot{display:flex;align-items:center;min-width:0}
.${p}-reply-head{width:100%;text-align:start}
button.${p}-reply-head{cursor:pointer}
.${p}-reply-ops{margin-left:auto;white-space:nowrap}
.${p}-reply-usage{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${p}-prose{min-width:0;overflow-wrap:anywhere}
.${p}-prose pre{overflow-x:auto;white-space:pre;overflow-wrap:normal}
.${p}-prose table{display:block;overflow-x:auto}
.${p}-composer{display:grid}
.${p}-composer-dock{display:block;flex:none}
.${p}-composer-input{display:block;width:100%;min-width:0;resize:none;box-sizing:border-box}
.${p}-composer-bar{display:flex;align-items:stretch;min-width:0}
.${p}-composer-tool{flex:0 0 auto;max-width:14rem;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.${p}-composer-gap{flex:1 1 auto}
.${p}-composer-note{align-self:center;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${p}-composer-send,.${p}-composer-stop{flex:none;cursor:pointer}
.${p}-composer-stop:disabled{display:none}
.${p}-palette{overflow:auto;max-height:40vh}
.${p}-palette-over{position:absolute;z-index:2;max-height:45vh}
.${p}-palette-option{display:grid;grid-template-columns:minmax(8rem,14rem) minmax(0,1fr);align-items:baseline;width:100%;text-align:start;cursor:pointer}
.${p}-palette-option:disabled{cursor:not-allowed}
@media (max-width:639px){.${p}-palette-option{grid-template-columns:minmax(0,1fr)}}
`,
      ],
      [
        "graph",
        `.${p}-graph{min-width:0;overflow:auto}
.${p}-graph-svg{display:block;max-width:none}
.${p}-graph-drag{touch-action:none}
.${p}-graph-node{cursor:pointer}
.${p}-graph-node foreignObject{pointer-events:none}
.${p}-graph-edge{fill:none}
.${p}-graph-measure{position:absolute;inset:0 auto auto 0;visibility:hidden;pointer-events:none}
.${p}-graph-body{overflow-wrap:anywhere}
`,
      ],
      [
        "embed",
        `.${p}-embed-frame{display:block;width:100%}
.${p}-embed-full{position:fixed;inset:0;z-index:10000;margin:0}
.${p}-embed-full .${p}-embed-frame{height:calc(100% - 4rem)!important}
body.${p}-embed-open *:not(.${p}-embed-full):not(.${p}-embed-full *):not(:has(.${p}-embed-full)){visibility:hidden}
`,
      ],
      [
        "workbench",
        `.${p}-strip-viewport{flex:1 1 0;min-width:0;overflow:auto hidden;overscroll-behavior-x:contain;scroll-snap-type:x mandatory}
.${p}-strip-viewport[data-pm-programmatic-scroll]{scroll-snap-type:none}
.${p}-strip{position:relative;display:flex;height:100%;box-sizing:border-box}
.${p}-strip-reveal{position:absolute;top:0;height:1px;pointer-events:none}
.${p}-shell .${p}-strip-column{min-inline-size:0;max-inline-size:100%;box-sizing:border-box;overflow-wrap:anywhere;scroll-snap-align:start;container-type:inline-size}
.${p}-strip-column .${p}-shell-body{min-inline-size:0}
.${p}-strip-column .${p}-shell-title{flex:0 1 auto;min-inline-size:0}
.${p}-strip-column .${p}-shell-note{flex:1 1 0;min-inline-size:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${p}-strip-column:not([data-width="full"],.${p}-strip-wide) .${p}-shell-body *:not(.${p}-shell-body * *){max-inline-size:var(--${p}-measure)}
.${p}-strip-wide .${p}-shell-body{display:flex;flex-direction:column;flex:1;min-height:0;overflow:hidden}
.${p}-strip-fill .${p}-shell-body{overflow-x:clip}
.${p}-strip-wide .${p}-shell-body *:not(.${p}-shell-body * *){display:flex;flex-direction:column;flex:1;min-height:0;max-inline-size:none}
.${p}-strip-column:has(.${p}-stage[data-pm-empty]) .${p}-shell-head{display:none}
.${p}-title-button{all:unset;cursor:pointer;display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${p}-strip-bar{display:none}
@media (max-width:639px){.${p}-strip-bar:not(:empty){display:flex;flex:1;min-width:0;align-items:center}.${p}-strip-bar-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.${p}-strip-bar button{flex:none;white-space:nowrap}.${p}-shell:has(.${p}-strip-bar:not(:empty)) .${p}-strip-column .${p}-shell-head{display:none}}
.${p}-stage{position:relative;z-index:0;display:flex;flex-direction:column;flex:1;min-height:0}
.${p}-stage[data-pm-empty]{justify-content:center}
.${p}-stage[data-pm-empty] .${p}-stage-busy,.${p}-stage:not([data-pm-empty]) .${p}-stage-idle{display:none}
.${p}-stage[data-pm-empty] .${p}-transcript{flex:0 1 auto}
.${p}-stage[data-pm-empty] .${p}-stage-measure{margin-inline:auto;width:100%;max-width:46rem}
.${p}-stage-title{text-align:center}
.${p}-stage-recent{display:flex;flex-direction:column;align-items:stretch}
.${p}-statusline{flex:none;display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-start}
.${p}-statusline-meter{display:flex;flex-wrap:wrap;min-inline-size:0;font-variant-numeric:tabular-nums}
@media (max-width:1279px){.${p}-statusline{flex-wrap:nowrap}.${p}-wide-only{display:none}}
@media (max-width:639px){.${p}-statusline{justify-content:space-between}.${p}-statusline-meter{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.${p}-statusline-meter .${p}-hint{display:none}}
.${p}-drop{position:absolute;top:0;right:.75rem;z-index:20;min-width:13rem;display:grid}
.${p}-drop-item{display:flex;justify-content:flex-start;align-items:center;width:100%;text-align:start;cursor:pointer}
.${p}-drop .${p}-wide-only{display:inline}
.${p}-narrow-only{display:none}
@media (max-width:639px){.${p}-narrow-only{display:inline-flex}.${p}-drop{top:2rem}}
.${p}-float-end{position:absolute;right:1.5rem;bottom:5.75rem;z-index:2}
.${p}-fill :is(input:not([type="checkbox"]),select,textarea){width:100%;box-sizing:border-box}
.${p}-field-grid{display:grid;grid-template-columns:minmax(0,1fr);align-items:end}
.${p}-field-grid-caption{grid-column:1 / -1;display:flex;justify-content:space-between;align-items:center}
.${p}-field-grid .${p}-field-label{white-space:nowrap}
.${p}-field-grids{container-type:inline-size}
@container (min-width:40rem){.${p}-field-grid-3{grid-template-columns:repeat(3,minmax(11rem,1fr))}}
.${p}-halves-host{container-type:inline-size}
.${p}-halves div{min-width:0}
@container (min-width:1100px){.${p}-halves{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
.${p}-table-facts{width:100%;table-layout:fixed}
.${p}-table-facts th{width:8em;text-align:start}
.${p}-table-facts :is(th,td){vertical-align:top}
.${p}-table-facts code{overflow-wrap:anywhere}
.${p}-scroll-x{display:block;overflow-x:auto}
.${p}-scroll-x span{white-space:nowrap;overflow-wrap:normal}
@media (pointer:coarse){.${p}-scroll-x{overflow-x:scroll}}
.${p}-scroll-y{overflow:auto}
.${p}-pre-wrap{white-space:pre-wrap;overflow-wrap:anywhere}
.${p}-nowrap{white-space:nowrap;overflow-wrap:normal}
.${p}-inline{display:inline}
.${p}-block{display:block}
.${p}-end{margin-inline-start:auto}
.${p}-wrap-full{flex-basis:100%}
.${p}-disclosure summary{list-style:none;cursor:pointer}
.${p}-disclosure summary::-webkit-details-marker{display:none}
.${p}-disclosure:not([open]) summary{display:inline-block;max-inline-size:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom}
.${p}-disclosure[open] summary:first-of-type{display:block}
.${p}-stage-top{flex:0 1 auto;min-height:0;max-height:60%;overflow:auto}
.${p}-strip-cards .${p}-strip-column{overflow:hidden}
.${p}-no-ring,.${p}-no-ring *,.${p}-no-ring *:focus-visible{outline:none!important}
@media (min-width:1280px){.${p}-compact-only{display:none}}
.${p}-shell .${p}-strip-column .${p}-shell-body .${p}-actions-list{max-inline-size:none}
@media (max-width:639px){.${p}-shell:has(.${p}-strip-bar:not(:empty)) .${p}-doc-trail{display:none}}
.${p}-shell-page pre{white-space:pre-wrap;overflow-wrap:anywhere}
.${p}-disclosure-flat summary:first-of-type{display:none}
.${p}-grow{flex:1 1 auto;min-inline-size:0}
.${p}-align-end{align-items:end}
.${p}-align-base{align-items:baseline}
.${p}-align-center{align-items:center}
.${p}-self-start{align-self:flex-start}
[data-pm-focus="quiet"] *:focus-visible,[data-pm-focus="quiet"] *:focus{outline:none!important}
`,
      ],
      [
        "items",
        `.${p}-items{list-style:none;margin:0}
.${p}-items-row{display:flex;align-items:center;justify-content:space-between}
.${p}-items-row div:first-child{min-width:0}
.${p}-items-title,.${p}-items-note{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${p}-items-trail{flex:none;display:flex;align-items:center}
`,
      ],
      [
        "alert",
        `.${p}-alert p{margin:0}
.${p}-alert-notice,.${p}-alert-panel{display:flex;flex-direction:column;min-width:0}
.${p}-alert .${p}-alert-title{margin:0}
.${p}-alert[hidden]{display:none}
`,
      ],
      [
        "progress",
        `.${p}-progress-track{position:relative;width:100%;overflow:hidden}
.${p}-progress-bar{height:100%}
.${p}-progress[data-${p}-busy] .${p}-progress-bar{width:40%}
`,
      ],
      [
        "spinner",
        `.${p}-spinner{display:inline-flex;align-items:center}
.${p}-spinner-mark{flex:none;display:block;width:1rem;height:1rem}
`,
      ],
      [
        "skeleton",
        `.${p}-skeleton{display:flex;flex-direction:column}
.${p}-skeleton-line{height:.8rem}
.${p}-skeleton-line:last-child:not(:first-child){width:60%}
`,
      ],
      [
        "tip",
        `.${p}-tip{position:relative;display:inline-flex}
.${p}-tip::after{content:attr(data-${p}-tip);position:absolute;z-index:${overlay};bottom:calc(100% + .35rem);left:50%;transform:translateX(-50%);width:max-content;max-width:16rem;pointer-events:none;opacity:0}
.${p}-tip:is(:hover,:focus-visible,:focus-within)::after{opacity:1}
`,
      ],
      [
        "tabs",
        `.${p}-tabs{display:flex;overflow-x:auto}
.${p}-tab{flex:none;cursor:pointer;white-space:nowrap}
`,
      ],
      [
        "pager",
        `.${p}-pager{display:flex;align-items:center;flex-wrap:wrap}
.${p}-pager-item{display:inline-flex;align-items:center;justify-content:center;min-width:2rem;height:2rem;cursor:pointer}
.${p}-pager-item:disabled{cursor:not-allowed}
`,
      ],
      [
        "steps",
        `.${p}-steps{display:flex;list-style:none;margin:0;counter-reset:${p}-step}
.${p}-step{flex:1 1 0;min-width:0;display:flex;align-items:center;counter-increment:${p}-step;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${p}-step::before{content:counter(${p}-step);flex:none;display:inline-flex;align-items:center;justify-content:center;width:1.5rem;height:1.5rem}
`,
      ],
      [
        "accordion",
        `.${p}-accordion-item summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;list-style:none}
.${p}-accordion-item summary::-webkit-details-marker{display:none}
.${p}-accordion-item summary::after{content:"";flex:none;width:.45rem;height:.45rem;transform:rotate(45deg)}
.${p}-accordion-item[open] summary::after{transform:rotate(225deg)}
`,
      ],
      [
        "menu",
        `.${p}-menu-button{position:relative;display:inline-block}
.${p}-menu-button summary{display:inline-flex;align-items:center;cursor:pointer;list-style:none}
.${p}-menu-button summary::-webkit-details-marker{display:none}
.${p}-menu-button summary::after{content:"";flex:none;width:.4rem;height:.4rem;transform:rotate(45deg) translateY(-.15rem)}
.${p}-menu-list{position:absolute;z-index:${overlay};top:calc(100% + .25rem);left:0;display:flex;flex-direction:column;min-width:10rem}
.${p}-menu-item{display:block;width:100%;text-align:left;cursor:pointer;white-space:nowrap}
`,
      ],
      [
        "icon",
        `.${p}-icon-btn{display:inline-flex;align-items:center;justify-content:center;flex:none;width:2rem;height:2rem;cursor:pointer}
.${p}-icon-btn:disabled{cursor:not-allowed}
`,
      ],
      [
        "radios",
        `.${p}-radios{display:flex;flex-direction:column;margin:0;min-width:0}
.${p}-radio{display:inline-flex;align-items:center;cursor:pointer}
.${p}-radio input{flex:none;margin:0}
`,
      ],
      [
        "segmented",
        `.${p}-segmented{display:inline-flex}
.${p}-segment{flex:none;cursor:pointer;white-space:nowrap}
`,
      ],
      [
        "range",
        `.${p}-range{display:flex;align-items:center}
.${p}-range input{flex:1 1 auto;min-width:0;margin:0}
.${p}-range-value{flex:none;min-width:2.5rem;text-align:right;font-variant-numeric:tabular-nums}
`,
      ],
      [
        "search",
        `.${p}-search{display:flex}
.${p}-search .${p}-input{flex:1 1 auto;min-width:0;width:100%}
`,
      ],
      [
        "toolbar",
        `.${p}-toolbar{display:flex;align-items:center;flex-wrap:wrap}
.${p}-tool-group{display:inline-flex;flex:none}
.${p}-tool{display:inline-flex;align-items:center;justify-content:center;flex:none;min-width:2.125rem;height:2.125rem;cursor:pointer;white-space:nowrap}
.${p}-tool:disabled{cursor:not-allowed}
.${p}-tool-group .${p}-tool + .${p}-tool{margin-left:-1px}
.${p}-tool-group .${p}-tool:is(:hover,:focus-visible,[aria-pressed="true"]){position:relative;z-index:1}
`,
      ],
      [
        "splitter",
        `.${p}-splitter{flex:none;position:relative;z-index:1;touch-action:none}
.${p}-splitter[aria-orientation="vertical"]{width:6px;cursor:col-resize}
.${p}-splitter[aria-orientation="horizontal"]{height:8px;cursor:row-resize}
`,
      ],
      [
        "rows",
        `.${p}-rows{overflow:auto;white-space:pre}
.${p}-rows-row{position:relative;width:max-content;min-width:100%;min-height:1.7em;cursor:default;user-select:none;-webkit-user-select:none}
`,
      ],
      [
        "code",
        `.${p}-code-input{display:block;width:100%;min-height:8rem;resize:none;overflow:auto;white-space:pre;tab-size:2}
`,
      ],
      [
        "status",
        `.${p}-statusline{display:block}
`,
      ],
      [
        "example",
        `.${p}-example :is(h1,h2,h3):first-child{margin-top:0}
.${p}-example p:last-child{margin-bottom:0}
`,
      ],
      [
        "cluster",
        `.${p}-cluster{display:flex;flex-wrap:wrap;align-items:center}
`,
      ],
      [
        "split",
        `.${p}-halves{display:flex;min-height:7rem}
.${p}-split[data-orientation="horizontal"]{flex-direction:column}
.${p}-split-pane{flex:1 1 0;min-width:0;min-height:0;overflow:auto}
`,
      ],
      [
        "swatches",
        `.${p}-swatches{display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr))}
.${p}-swatch{display:grid;grid-template-columns:2.25rem 1fr;grid-template-rows:auto auto;align-items:center}
.${p}-swatch-chip{grid-row:1 / 3;width:2.25rem;height:2.25rem}
`,
      ],
      [
        "preview",
        `.${p}-preview-bar{display:flex;align-items:center;justify-content:space-between;height:2.25rem}
.${p}-preview iframe{display:block;width:100%;height:min(34rem,62vh);border-style:none}
`,
      ],
      [
        "trail",
        `.${p}-trail{flex:none;display:flex;align-items:stretch;height:2rem;overflow-x:auto}
.${p}-trail button{flex:none;cursor:pointer;white-space:nowrap;max-width:14rem;overflow:hidden;text-overflow:ellipsis}
.${p}-trail button + button::before{content:"›"}
`,
      ],
      [
        "popover",
        `.${p}-popover{position:relative;display:inline-block}
.${p}-popover summary{display:inline-flex;align-items:center;cursor:pointer;list-style:none}
.${p}-popover summary::-webkit-details-marker{display:none}
.${p}-popover-body{position:absolute;z-index:${overlay};top:calc(100% + .35rem);left:0;width:max-content;max-width:min(20rem,80vw)}
`,
      ],
      [
        "drawer",
        `.${p}-drawer{position:fixed;z-index:${overlay};top:0;bottom:0;right:0;display:flex;flex-direction:column;width:min(22rem,88vw)}
.${p}-drawer[data-${p}-side="left"]{right:auto;left:0}
.${p}-drawer-head{flex:none;display:flex;align-items:center;justify-content:space-between}
.${p}-drawer-body{flex:1 1 auto;min-height:0;overflow-y:auto}
`,
      ],
      [
        "checks",
        `.${p}-checks{display:flex;flex-direction:column;margin:0;min-width:0}
.${p}-checks-item{display:inline-flex;align-items:center;cursor:pointer}
.${p}-checks-item input{flex:none;margin:0}
`,
      ],
      [
        "sort",
        `.${p}-sort{display:inline-flex;align-items:center;cursor:pointer;white-space:nowrap}
.${p}-sort::after{content:"↕";flex:none}
th[aria-sort="ascending"] .${p}-sort::after{content:"↑"}
th[aria-sort="descending"] .${p}-sort::after{content:"↓"}
`,
      ],
      [
        "calendar",
        `.${p}-calendar{display:inline-flex;flex-direction:column}
.${p}-calendar-head{display:flex;align-items:center;justify-content:space-between}
.${p}-calendar-grid{border-collapse:collapse}
.${p}-calendar-grid :is(th,td){text-align:center}
.${p}-calendar-day{display:inline-flex;align-items:center;justify-content:center;width:2.1rem;height:2.1rem;cursor:pointer}
`,
      ],
    ],
    only,
  );

/** What the appearance sheet hands the parts: its own
 * resolved values, so both sheets dress alike. */
export type PartsLook = Readonly<{
  p: SoftStr;
  text: SoftStr;
  surface: SoftStr;
  muted: SoftStr;
  wash: SoftStr;
  rule: SoftStr;
  hair: SoftStr;
  radius: SoftStr;
  round: SoftStr;
  mono: SoftStr;
  elevation: SoftStr;
  quick: SoftStr;
  ease: SoftStr;
  fade: SoftStr;
  current: SoftStr;
  press: SoftStr;
  hover: SoftStr;
  danger: SoftStr;
  tone: (name: SoftStr, part: SoftStr) => SoftStr;
  tones: ReadonlyArray<SoftStr>;
}>;

/** The dress of the basic parts. */
export const partsAppearanceCss = (
  l: PartsLook,
  only: ReadonlyArray<KitPart> = kitParts,
): SoftStr => {
  const p = l.p;
  const toned = (part: SoftStr): SoftStr =>
    l.tones
      .map(
        (name: SoftStr): SoftStr =>
          `.${p}-${part}-${name}{background:${l.tone(name, "surface")};color:${l.tone(name, "text")};border-color:${l.tone(name, "border")}}`,
      )
      .join("\n");
  return pickRows(
    [
      ["", "\n"],
      [
        "badge",
        `.${p}-badge{padding:.05rem .45rem;border:${l.rule};border-radius:${l.radius};font-size:.75rem;line-height:1.5;font-weight:400;color:${l.text}}
${toned("badge")}
`,
      ],
      [
        "tag",
        `.${p}-tag{gap:.25rem;padding:.1rem .5rem;border:${l.hair};border-radius:${l.radius};background:${l.wash};font-size:.8125rem;line-height:1.5;color:${l.text}}
.${p}-tag-remove{width:1.1rem;height:1.1rem;margin-right:-.2rem;padding:0;border:0;border-radius:${l.radius};background:none;color:inherit;font-size:.9rem;line-height:1;transition:background-color ${l.quick} ${l.fade},color ${l.quick} ${l.fade}}
.${p}-tag-remove:hover,.${p}-tag-remove:focus-visible{${l.press};outline:0}
`,
      ],
      [
        "card",
        `.${p}-card{border:${l.rule};border-radius:${l.radius};background:${l.surface};color:${l.text}}
.${p}-card-head{padding:.7rem 1rem;border-bottom:${l.rule};font-size:.9375rem;font-weight:400}
.${p}-card-body{padding:1rem;font-size:.875rem}
.${p}-card-body :is(p,ul,ol):first-child{margin-top:0}
.${p}-card-body :is(p,ul,ol):last-child{margin-bottom:0}
.${p}-card-foot{gap:.5rem;padding:.7rem 1rem;border-top:${l.hair}}
`,
      ],
      [
        "table",
        `.${p}-table{font-size:.875rem;color:${l.text}}
.${p}-table th{padding:.5rem .75rem;border-bottom:${l.rule};font-weight:400}
.${p}-table td{padding:.5rem .75rem;border-bottom:${l.hair}}
.${p}-table tbody tr:hover{${l.hover}}
`,
      ],
      [
        "desc",
        `.${p}-desc{gap:.4rem 1.25rem;font-size:.875rem}
.${p}-desc dt{color:${l.muted}}
`,
      ],
      [
        "divider",
        `.${p}-divider{border:0;border-top:${l.hair};margin:1rem 0}
`,
      ],
      [
        "avatar",
        `.${p}-avatar{border:${l.rule};border-radius:${l.round};background:${l.wash};color:${l.text};font-size:.875rem;font-weight:400;line-height:1}
`,
      ],
      [
        "code",
        `.${p}-code{padding:.8rem 1rem;border:${l.hair};border-radius:${l.radius};background:${l.wash};font-family:${l.mono};font-size:.8125rem;line-height:1.6;color:${l.text}}
.${p}-code-add{background:var(--${p}-success-surface)}
.${p}-code-del{background:var(--${p}-danger-surface)}
.${p}-code-hunk{color:${l.muted}}
`,
      ],
      [
        "empty",
        `.${p}-empty{gap:.5rem;padding:2rem 1rem;border:1px dashed ${l.muted};border-radius:${l.radius};color:${l.muted};font-size:.875rem}
.${p}-empty-title{font-size:.9375rem;font-weight:400;color:${l.text}}
.${p}-empty .${p}-btn{margin-top:.5rem}
`,
      ],
      [
        "actionList",
        `.${p}-actions-list{padding:0;border-top:${l.hair}}
.${p}-action{gap:.15rem .75rem;padding:.5rem .6rem;border:0;border-bottom:${l.hair};border-radius:0;background:none;color:${l.text};font:inherit;font-size:.8125rem;line-height:1.45;transition:background-color ${l.quick} ${l.fade},color ${l.quick} ${l.fade}}
.${p}-action:hover:not(:disabled){${l.hover}}
.${p}-action[aria-current],.${p}-actions-list [aria-current] .${p}-action{box-shadow:inset 0 0 0 2px ${l.text};font-weight:600}
.${p}-action-meta,.${p}-action-note{color:${l.muted};font-size:.72rem;font-weight:400}
.${p}-action-code{font-family:${l.mono};font-size:.78rem}
.${p}-action-failed .${p}-action-status{color:var(--${p}-danger-text)}
`,
      ],
      [
        "conversation",
        `.${p}-transcript{padding:0 1.5rem 1rem}
.${p}-exchange{padding-bottom:1.5rem}
.${p}-said{margin:1.5rem 0 1rem;padding:.7rem 1rem;background:${l.text};color:${l.surface};font-size:.9375rem;line-height:1.6}
.${p}-said-label{margin-bottom:.1rem;font-size:.6875rem;opacity:.7}
.${p}-said-quoted{background:${l.wash};color:${l.text}}
.${p}-said-quoted .${p}-said-label{color:${l.muted};opacity:1}
.${p}-reply{margin:0 0 .75rem;border:${l.rule};background:${l.surface};transition:border-color ${l.quick} ${l.fade},box-shadow ${l.quick} ${l.fade}}
.${p}-reply[data-unit]:hover{border-color:${l.text}}
.${p}-reply[aria-current]{box-shadow:inset 0 0 0 1px ${l.text}}
.${p}-reply-part{padding:.9rem 1rem}
.${p}-reply-part + .${p}-reply-part{border-top:${l.hair}}
.${p}-reply-label{margin-bottom:.4rem;color:${l.muted};font-size:.75rem;font-weight:600}
.${p}-reply-head{gap:.5rem;padding:.45rem 1rem;border:0;background:none;color:${l.muted};font:inherit;font-size:.75rem}
button.${p}-reply-head:hover,.${p}-reply[aria-current] .${p}-reply-head{color:${l.text}}
.${p}-reply-who{font-weight:700;color:${l.text}}
.${p}-reply-ops{font-weight:600}
.${p}-reply-usage button{display:inline;padding:0;border:0;background:none;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:2px;cursor:pointer}
.${p}-reply-foot{gap:.5rem;padding:.35rem .5rem .35rem 1rem;border-top:${l.hair};color:${l.muted};font-size:.72rem}
.${p}-prose{font-size:.9375rem;line-height:1.75;color:${l.text}}
.${p}-prose :is(p,ul,ol,blockquote,figure,hr,table){margin:.75em 0}
.${p}-prose :is(h1,h2,h3,h4){margin:1.25em 0 .5em;font-size:1em;font-weight:650}
.${p}-prose :is(ul,ol){padding-left:1.5em}
.${p}-prose li{margin:.2em 0}
.${p}-prose blockquote{padding-left:.9em;border-left:3px solid var(--${p}-border);color:${l.muted}}
.${p}-prose hr{border:0;border-top:${l.hair}}
.${p}-prose figcaption{color:${l.muted};font-size:.85em}
.${p}-prose code{font-family:${l.mono};font-size:.875em}
.${p}-prose pre{padding:.7rem .85rem;background:${l.wash};font-size:.8125rem;line-height:1.55}
.${p}-prose pre code{font-size:inherit}
.${p}-prose table{border-collapse:collapse;border:${l.hair}}
.${p}-prose :is(th,td){padding:.3rem .55rem;border:${l.hair};text-align:left}
.${p}-composer{border:${l.rule};background:${l.surface}}
.${p}-composer-dock{padding:.75rem 1.25rem 1rem;border-top:${l.hair}}
.${p}-stage[data-pm-empty] .${p}-composer-dock{padding-block:1rem;border-top:0}
@media (max-width:639px){.${p}-composer-dock{padding:.5rem .85rem .75rem}}
.${p}-composer-input{padding:.7rem .85rem;border:0;background:none;color:${l.text};font:inherit;font-size:.9375rem;line-height:1.5;min-height:2.75rem}
.${p}-composer-input:focus{outline:0}
.${p}-composer-bar{min-height:2.5rem;border-top:${l.hair}}
.${p}-composer-tool{padding:0 .85rem;border:0;border-right:${l.hair};border-radius:0;background:none;color:${l.muted};font:inherit;font-size:.75rem}
.${p}-composer-tool:hover:not(:disabled),.${p}-composer-tool[aria-pressed="true"]{color:${l.text}}
.${p}-composer-note{padding:0 .75rem;color:${l.muted};font-size:.75rem}
.${p}-composer-stop{padding:0 .85rem;border:0;border-left:${l.hair};background:none;color:var(--${p}-danger-text);font:inherit;font-size:.75rem}
.${p}-composer-send{padding:0 1.5rem;border:0;border-radius:0;background:${l.text};color:${l.surface};font:inherit;font-size:.8125rem;font-weight:600}
.${p}-composer-send:disabled{opacity:.45}
.${p}-composer-roomy .${p}-composer-input{min-height:7rem;padding:1.1rem 1.25rem .8rem;font-size:1rem}
.${p}-palette{padding:.25rem 0;border-top:${l.hair}}
.${p}-palette-over{padding:0;border:${l.hair};background:${l.surface};box-shadow:${l.elevation}}
.${p}-palette-option{gap:.75rem;padding:.35rem .75rem;border:0;border-radius:0;background:none;color:${l.text};font:inherit;font-size:.8125rem}
.${p}-palette-option:hover:not(:disabled){${l.hover}}
.${p}-palette-option[aria-selected="true"]{background:${l.wash};font-weight:600}
.${p}-palette-option:disabled{opacity:.5}
.${p}-palette-name{font-family:${l.mono};font-size:.78rem}
.${p}-palette-desc{color:${l.muted}}
`,
      ],
      [
        "graph",
        `.${p}-graph{border:${l.rule}}
.${p}-graph-svg{background:${l.surface};color:${l.text}}
.${p}-graph-node rect{fill:${l.surface};stroke:var(--${p}-graph-tone,var(--${p}-text));stroke-width:1}
.${p}-graph-node:hover rect{fill:${l.wash}}
.${p}-graph-current rect{stroke-width:3}
.${p}-graph-node:is(.${p}-graph-selected,:focus-visible) rect{fill:${l.wash};stroke:${l.text};stroke-width:3}
.${p}-graph-edge{stroke:currentColor;stroke-width:1.4}
.${p}-graph-edge-soft{stroke-dasharray:3 3}
.${p}-graph-label{fill:${l.muted};font-size:11px;paint-order:stroke;stroke:${l.surface};stroke-width:4px}
.${p}-graph-body{color:${l.muted};font-size:12px;line-height:18px}
.${p}-graph-body *:first-child{font-size:13px;color:${l.text}}
.${p}-graph-id{font-family:inherit;font-size:12px;font-weight:400;color:${l.muted}}
`,
      ],
      [
        "embed",
        `.${p}-embed{margin:8px 0}
.${p}-embed-note{margin:0 0 4px}
.${p}-embed-frame{height:320px;border:${l.hair};border-radius:${l.radius};background:#fff}
.${p}-embed-bare{border:0}
.${p}-embed-full{padding:8px;background:${l.surface}}
.${p}-embed-close{margin-bottom:4px}
`,
      ],
      [
        "workbench",
        `.${p}-strip-column + .${p}-strip-column{border-left:${l.hair}}
.${p}-strip .${p}-strip-column ~ .${p}-strip-column{animation:none}
.${p}-strip-wide .${p}-shell-body,.${p}-strip-flush .${p}-shell-body{padding:0}
.${p}-strip-fade .${p}-shell-body{animation:${p}-fade .45s ${l.fade} both}
@keyframes ${p}-fade{from{opacity:0}to{opacity:1}}
.${p}-strip-bar{gap:.4rem}
.${p}-stage-title{margin:0 0 1rem;font-size:1.5rem;font-weight:600}
.${p}-stage-recent{margin-top:1.5rem}
.${p}-stage[data-pm-empty] .${p}-composer-input{min-height:7rem;padding:1.1rem 1.25rem .8rem;font-size:1rem}
.${p}-stage[data-pm-empty] .${p}-palette{border-top:0}
.${p}-statusline{gap:.3rem .8rem;padding:.15rem 1.25rem;border-bottom:${l.hair}}
.${p}-statusline-meter{gap:.3rem .8rem;color:${l.muted};font-size:.75rem}
@media (max-width:639px){.${p}-statusline{padding-inline:.65rem}.${p}-statusline-meter{font-size:.72rem}}
.${p}-drop{border:${l.rule};border-top:0;background:${l.surface}}
.${p}-drop-item{min-height:2.25rem;margin:0;padding:.45rem .75rem;border:0;border-bottom:${l.hair};border-radius:0;background:none;color:${l.text};font:inherit;font-size:.8125rem}
.${p}-drop-item:hover:not(:disabled){${l.hover}}
.${p}-field-grid{gap:.4rem}
.${p}-field-grid + .${p}-field-grid{border-top:${l.hair};padding-top:.5rem;margin-top:.5rem}
.${p}-field-grid-caption{gap:.4rem}
.${p}-halves{gap:2rem}
.${p}-scroll-y{max-height:55vh}
.${p}-raw{font:12px/1.55 ${l.mono}}
.${p}-disclosure:not([open]) summary{padding:.15rem .55rem;border:${l.rule};font-size:.8125rem;color:${l.text}}
.${p}-disclosure[open]{border:${l.rule};margin-block:.35rem}
.${p}-disclosure[open] summary:first-of-type{padding:.3rem .6rem;border-bottom:${l.hair};${l.hover};font-size:.8125rem;color:${l.text}}
.${p}-disclosure[open] summary:first-of-type ~ *{margin-inline:.6rem}
.${p}-strip-cards,.${p}-strip-viewport:has(.${p}-strip-cards){background:var(--${p}-surface-2)}
.${p}-shell .${p}-strip-cards .${p}-strip-column{border:${l.hair};border-radius:${l.radius};background:${l.surface}}
.${p}-strip-cards .${p}-strip-column + .${p}-strip-column{border-left:${l.hair}}
.${p}-stage-top{padding:0 1.25rem;border-bottom:${l.hair}}
@media (max-width:639px){.${p}-stage-top{padding-inline:.65rem}}
.${p}-state[data-pm-state="running"]{color:var(--${p}-primary-base)}
.${p}-state[data-pm-state="completed"]{color:var(--${p}-success-base)}
.${p}-state:is([data-pm-state="failed"],[data-pm-state="timed_out"]){color:var(--${p}-danger-base)}
.${p}-btn-sm{min-height:2rem;padding:.25rem .6rem;font-size:.75rem;line-height:1.2}
.${p}-shell-page :is(td,th){border-bottom:${l.hair};padding:.3rem .55rem;text-align:start}
.${p}-composer[data-drop]{outline:2px dashed ${l.text};outline-offset:2px}
.${p}-disclosure-flat,.${p}-disclosure-flat[open]{border:0;margin:0}
.${p}-disclosure-flat[open] summary:first-of-type ~ *{margin-inline:0}
.${p}-disclosure-quiet:not([open]) summary,.${p}-disclosure-quiet[open] summary:first-of-type{padding:.25rem 0;border:0;background:none;font-size:.78rem;color:${l.muted}}
.${p}-disclosure-quiet[open]{border:0}
.${p}-mono{font-family:${l.mono}}
.${p}-no-ring :is(.${p}-input,textarea,select):focus{box-shadow:none!important}
.${p}-banner{margin-top:1rem;font-family:${l.mono};font-size:.875rem;color:${l.muted};white-space:pre}
`,
      ],
      [
        "items",
        `.${p}-items,ul.${p}-items{margin:0;padding:0;border-top:${l.hair};font-size:.875rem}
.${p}-items-row{gap:1rem;padding:.6rem .25rem;border-bottom:${l.hair}}
.${p}-items-title{font-weight:400;color:${l.text}}
.${p}-items-note{font-size:.8125rem;color:${l.muted}}
.${p}-items-trail{gap:.5rem}
`,
      ],
      [
        "alert",
        `.${p}-alert{padding:.7rem .9rem;border:${l.rule};border-left-width:4px;border-radius:${l.radius};font-size:.875rem;line-height:1.6}
${toned("alert")}
.${p}-alert .${p}-alert-title{padding:0;border:0;font-weight:400}
.${p}-alert-notice,.${p}-alert-panel{padding:.75rem 1rem}
.${p}-alert-notice{gap:.25rem;border-color:${l.tone("primary", "text")};background:${l.tone("primary", "surface")};color:${l.muted};border-top:0;border-right:0;border-bottom:0}
.${p}-alert-notice .${p}-alert-title{font-size:1rem;color:${l.text}}
.${p}-alert-panel{gap:.75rem;margin-top:1.5rem;border:${l.rule};background:${l.tone("primary", "surface")};color:${l.text}}
.${p}-alert-panel .${p}-alert-title{font-size:1.25rem}
.${p}-alert-body :is(p,ul,ol):first-child{margin-top:0}
.${p}-alert-body :is(p,ul,ol):last-child{margin-bottom:0}
`,
      ],
      [
        "progress",
        `.${p}-progress-track{height:.5rem;border:${l.rule};border-radius:${l.round};background:${l.surface}}
.${p}-progress-bar{background:${l.text};transition:width ${l.quick} ${l.ease}}
.${p}-progress[data-${p}-busy] .${p}-progress-bar{animation:${p}-busy 1.2s linear infinite}
`,
      ],
      [
        "",
        `@keyframes ${p}-busy{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
`,
      ],
      [
        "spinner",
        `.${p}-spinner{gap:.5rem;font-size:.875rem;color:${l.muted}}
.${p}-spinner-mark{border:2px solid ${l.muted};border-top-color:${l.text};border-radius:${l.round};animation:${p}-spin .8s linear infinite}
`,
      ],
      [
        "",
        `@keyframes ${p}-spin{to{transform:rotate(360deg)}}
`,
      ],
      [
        "skeleton",
        `.${p}-skeleton{gap:.55rem}
.${p}-skeleton-line{border-radius:${l.radius};background:${l.wash};animation:${p}-pulse 1.4s ease-in-out infinite}
`,
      ],
      [
        "",
        `@keyframes ${p}-pulse{50%{opacity:.45}}
`,
      ],
      [
        "tip",
        `.${p}-tip{text-decoration:underline dotted;text-underline-offset:.2em;cursor:help}
.${p}-tip::after{padding:.3rem .5rem;border-radius:${l.radius};${l.current};font-size:.75rem;line-height:1.4;font-weight:400;text-decoration:none;white-space:normal;transition:opacity ${l.quick} ${l.fade}}
.${p}-tip:focus-visible{outline:${l.rule};outline-offset:2px}
`,
      ],
      [
        "tabs",
        `.${p}-tabs{border-bottom:${l.rule}}
.${p}-tab{padding:.5rem .9rem;border:0;border-radius:${l.radius} ${l.radius} 0 0;background:none;color:${l.muted};font:inherit;font-size:.875rem;transition:background-color ${l.quick} ${l.fade},color ${l.quick} ${l.fade}}
.${p}-tab:hover{${l.hover}}
.${p}-tab[aria-selected="true"]{${l.current};font-weight:400}
.${p}-tab:focus-visible{outline:${l.rule};outline-offset:-2px}
`,
      ],
      [
        "pager",
        `.${p}-pager{gap:.25rem;font-size:.875rem;color:${l.text}}
.${p}-pager-item{padding:0 .4rem;border:${l.rule};border-radius:${l.radius};background:${l.surface};color:${l.text};font:inherit;font-size:.8125rem;transition:background-color ${l.quick} ${l.fade},color ${l.quick} ${l.fade}}
.${p}-pager-item:hover:not(:disabled),.${p}-pager-item:focus-visible{${l.press};outline:0}
.${p}-pager-item[aria-current]{${l.current};cursor:default}
.${p}-pager-item:disabled{opacity:.4}
`,
      ],
      [
        "steps",
        `.${p}-steps,ol.${p}-steps{margin:0;padding:0;gap:.75rem;font-size:.8125rem;color:${l.muted}}
.${p}-step{gap:.45rem}
.${p}-step::before{border:${l.rule};border-radius:${l.round};font-size:.75rem;color:${l.text};background:${l.surface}}
.${p}-step[aria-current]{color:${l.text};font-weight:400}
.${p}-step[aria-current]::before{${l.current}}
.${p}-step[data-done]::before{content:"✓";background:${l.wash}}
`,
      ],
      [
        "accordion",
        `.${p}-accordion{border-top:${l.rule}}
.${p}-accordion-item{border-bottom:${l.rule}}
.${p}-accordion-item summary{gap:1rem;padding:.7rem .25rem;font-size:.9375rem;font-weight:400;color:${l.text}}
.${p}-accordion-item summary:hover{${l.hover}}
.${p}-accordion-item summary:focus-visible{outline:${l.rule};outline-offset:-1px}
.${p}-accordion-item summary::after{border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;margin-right:.4rem;transition:transform ${l.quick} ${l.ease}}
.${p}-accordion-body{padding:.25rem .25rem 1rem;font-size:.875rem}
`,
      ],
      [
        "menu",
        `.${p}-menu-button summary{gap:.5rem;padding:.45rem .8rem;border:${l.rule};border-radius:${l.radius};background:${l.surface};color:${l.text};font-size:.875rem;font-weight:400}
.${p}-menu-button summary:hover,.${p}-menu-button summary:focus-visible,.${p}-menu-button[open] summary{${l.press};outline:0}
.${p}-menu-button summary::after{border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor}
.${p}-menu-list{padding:.25rem;border:${l.rule};border-radius:${l.radius};background:${l.surface};box-shadow:${l.elevation}}
.${p}-menu-item{padding:.4rem .6rem;border:0;border-radius:${l.radius};background:none;color:${l.text};font:inherit;font-size:.875rem}
.${p}-menu-item:hover,.${p}-menu-item:focus-visible{${l.press};outline:0}
.${p}-menu-item[data-danger]{color:${l.danger}}
.${p}-menu-item[data-danger]:is(:hover,:focus-visible){background:${l.danger};color:${l.surface}}
`,
      ],
      [
        "icon",
        `.${p}-icon-btn{padding:0;border:${l.rule};border-radius:${l.radius};background:${l.surface};color:${l.text};font-size:1rem;line-height:1;transition:background-color ${l.quick} ${l.fade},color ${l.quick} ${l.fade}}
.${p}-icon-btn:hover:not(:disabled),.${p}-icon-btn:focus-visible{${l.press};outline:0}
.${p}-icon-btn:disabled{opacity:.45}
.${p}-icon-btn-round{border-radius:50%;box-shadow:${l.elevation}}
`,
      ],
      [
        "radios",
        `.${p}-radios{gap:.4rem;padding:0;border:0}
.${p}-radios legend{padding:0;margin-bottom:.35rem}
.${p}-radio{gap:.5rem;font-size:.875rem;color:${l.text}}
.${p}-radio input{appearance:none;width:1rem;height:1rem;border:${l.rule};border-radius:${l.round};background:${l.surface}}
.${p}-radio input:checked{box-shadow:inset 0 0 0 3px ${l.surface};background:${l.text}}
.${p}-radio input:focus-visible{outline:${l.rule};outline-offset:2px}
`,
      ],
      [
        "segmented",
        `.${p}-segmented{border:${l.rule};border-radius:${l.radius};overflow:hidden}
.${p}-segment{padding:.4rem .85rem;border:0;border-right:${l.rule};background:${l.surface};color:${l.text};font:inherit;font-size:.8125rem;transition:background-color ${l.quick} ${l.fade},color ${l.quick} ${l.fade}}
.${p}-segment:last-child{border-right:0}
.${p}-segment:hover{${l.hover}}
.${p}-segment[aria-pressed="true"]{${l.current}}
.${p}-segment:focus-visible{outline:${l.rule};outline-offset:-3px}
`,
      ],
      [
        "range",
        `.${p}-range{gap:.75rem}
.${p}-range input{accent-color:${l.text}}
.${p}-range-value{font-size:.8125rem;color:${l.muted}}
`,
      ],
      [
        "",
        `.${p}-input[type="file"]{padding:.3rem}
.${p}-input[type="file"]::file-selector-button{margin-right:.6rem;padding:.25rem .6rem;border:${l.rule};border-radius:${l.radius};background:${l.surface};color:${l.text};font:inherit;font-size:.8125rem;cursor:pointer}
`,
      ],
      [
        "toolbar",
        `.${p}-toolbar{gap:.75rem}
.${p}-tool{padding:0 .75rem;border:${l.rule};border-radius:${l.radius};background:${l.surface};color:${l.text};font:inherit;font-size:.8125rem;line-height:1;transition:background-color ${l.quick} ${l.fade},color ${l.quick} ${l.fade}}
.${p}-tool-icon{padding:0;font-size:1rem}
.${p}-tool:hover:not(:disabled),.${p}-tool:focus-visible{${l.press};outline:0}
.${p}-tool[aria-pressed="true"]{${l.current}}
.${p}-tool:disabled{opacity:.45}
.${p}-tool-group .${p}-tool:not(:first-child){border-top-left-radius:0;border-bottom-left-radius:0}
.${p}-tool-group .${p}-tool:not(:last-child){border-top-right-radius:0;border-bottom-right-radius:0}
`,
      ],
      [
        "splitter",
        `.${p}-splitter{background:transparent;transition:background-color ${l.quick} ${l.fade}}
.${p}-splitter:is(:hover,:focus-visible,[data-dragging]){background:color-mix(in srgb,${l.text} 35%,transparent);outline:0}
`,
      ],
      [
        "rows",
        `.${p}-rows,.${p}-code-input{padding:.875rem;border:0;background:none;color:${l.text};font-family:${l.mono};font-size:.8125rem;line-height:1.7}
.${p}-rows-row:hover{${l.hover}}
.${p}-rows-row[aria-selected="true"],.${p}-rows-row[aria-selected="true"]:hover{background:color-mix(in srgb,${l.text} 18%,${l.surface})}
.${p}-rows-row[aria-invalid="true"]{text-decoration:underline wavy ${l.danger}}
.${p}-rows-row:focus-visible{outline:${l.rule};outline-offset:-1px}
`,
      ],
      [
        "code",
        `.${p}-code-input:focus-visible{outline:0;box-shadow:inset 0 -1px 0 ${l.text}}
`,
      ],
      [
        "status",
        `.${p}-statusline{padding:.5rem .875rem;border-top:${l.rule};font-size:.75rem;line-height:1.6;color:${l.muted}}
.${p}-statusline[data-error]{${l.current}}
`,
      ],
      [
        "example",
        `.${p}-example{margin:1rem 0;padding:1.25rem 1.4rem;border:${l.rule};border-radius:${l.radius}}
.${p}-example-item + .${p}-example-item{margin-top:.9rem}
.${p}-example table{margin:0}
`,
      ],
      [
        "cluster",
        `.${p}-cluster{gap:.6rem}
`,
      ],
      [
        "split",
        `.${p}-halves{border:${l.hair};border-radius:${l.radius}}
.${p}-split-pane{padding:.75rem;font-size:.875rem}
`,
      ],
      [
        "swatches",
        `.${p}-swatches{gap:.6rem;margin:.75rem 0}
.${p}-swatch{column-gap:.7rem;padding:.5rem;border:${l.hair};border-radius:${l.radius}}
.${p}-swatch-chip{border:${l.rule};border-radius:${l.radius}}
.${p}-swatch strong{font-size:.8125rem;font-weight:400;line-height:1.3}
.${p}-swatch code{padding:0;background:none;font-size:.7rem;line-height:1.3;color:${l.muted}}
`,
      ],
      [
        "preview",
        `.${p}-preview{margin:1rem 0;border:${l.rule};border-radius:${l.radius};overflow:hidden}
.${p}-preview-bar{gap:1rem;padding:0 .4rem 0 .9rem;border-bottom:${l.rule};font-size:.8125rem;font-weight:400}
.${p}-preview-bar a{font-weight:400;font-size:.75rem}
.${p}-preview iframe{background:${l.surface}}
`,
      ],
      [
        "trail",
        `.${p}-trail{border-bottom:${l.rule};background:${l.surface};font-size:.75rem}
.${p}-trail button{padding:0 .75rem;border:0;background:none;color:${l.muted};font:inherit}
.${p}-trail button + button::before{margin-right:.75rem;color:${l.muted}}
.${p}-trail button[aria-current]{color:${l.text};font-weight:400}
.${p}-trail button:hover{color:${l.text}}
`,
      ],
      [
        "popover",
        `.${p}-popover summary{padding:.45rem .8rem;border:${l.rule};border-radius:${l.radius};background:${l.surface};color:${l.text};font-size:.875rem;font-weight:400}
.${p}-popover summary:hover,.${p}-popover summary:focus-visible,.${p}-popover[open] summary{${l.press};outline:0}
.${p}-popover-body{padding:.75rem .9rem;border:${l.rule};border-radius:${l.radius};background:${l.surface};color:${l.text};font-size:.875rem;line-height:1.6;box-shadow:${l.elevation}}
.${p}-popover-body :is(p,ul,ol):first-child{margin-top:0}
.${p}-popover-body :is(p,ul,ol):last-child{margin-bottom:0}
`,
      ],
      [
        "drawer",
        `.${p}-drawer{border-left:${l.rule};background:${l.surface};color:${l.text};box-shadow:${l.elevation}}
.${p}-drawer[data-${p}-side="left"]{border-left:0;border-right:${l.rule}}
.${p}-drawer-head{gap:1rem;padding:.6rem .75rem .6rem 1rem;border-bottom:${l.rule};font-size:.9375rem;font-weight:400}
.${p}-drawer-body{padding:1rem;font-size:.875rem}
`,
      ],
      [
        "checks",
        `.${p}-checks{gap:.4rem;padding:0;border:0}
.${p}-checks legend{padding:0;margin-bottom:.35rem}
.${p}-checks-item{gap:.5rem;font-size:.875rem;color:${l.text}}
`,
      ],
      [
        "sort",
        `.${p}-sort{gap:.35rem;padding:0;border:0;background:none;color:inherit;font:inherit;font-weight:400}
.${p}-sort::after{font-size:.75rem;color:${l.muted}}
.${p}-sort:hover{text-decoration:underline}
.${p}-sort:focus-visible{outline:${l.rule};outline-offset:2px}
th[aria-sort="ascending"] .${p}-sort::after,th[aria-sort="descending"] .${p}-sort::after{color:${l.text}}
`,
      ],
      [
        "calendar",
        `.${p}-calendar{gap:.5rem;padding:.75rem;border:${l.rule};border-radius:${l.radius};background:${l.surface};color:${l.text}}
.${p}-calendar-head{gap:.5rem;font-size:.9375rem;font-weight:400}
.${p}-calendar-grid th{padding:.2rem 0;font-size:.75rem;font-weight:400;color:${l.muted}}
.${p}-calendar-grid td{padding:1px}
.${p}-calendar-day{padding:0;border:0;border-radius:${l.radius};background:none;color:${l.text};font:inherit;font-size:.8125rem;transition:background-color ${l.quick} ${l.fade},color ${l.quick} ${l.fade}}
.${p}-calendar-day:hover,.${p}-calendar-day:focus-visible{${l.press};outline:0}
.${p}-calendar-day[aria-pressed="true"]{${l.current}}
`,
      ],
      [
        "spinner",
        `@media (prefers-reduced-motion:reduce){.${p}-spinner-mark,.${p}-skeleton-line,.${p}-progress[data-${p}-busy] .${p}-progress-bar{animation:none}.${p}-tip::after{transition:none}}
`,
      ],
    ],
    only,
  );
};
