import { type SoftStr } from "plgg";
import {
  type KitPart,
  kitParts,
  pickRows,
} from "plggstrap/Meta/model/parts";
import { type Theme } from "plggstrap/Style/model/theme";
import { metricVar } from "plggstrap/Style/model/metric";
import { zValue } from "plggstrap/Style/model/zIndex";
import {
  minWidth,
  maxWidth,
} from "plggstrap/Style/model/breakpoint";
import {
  shareCss,
  shareOptions,
} from "plggstrap/Style/usecase/shareCss";

import { partsSystemCss } from "plggstrap/Component/usecase/partsCss";
import { frameCss } from "plggstrap/Navigate/model/marker";
import { shellBrandSystemCss } from "plggstrap/Appearance/usecase/shellBrandCss";
/**
 * THE UI SYSTEM as a stylesheet: structure and behaviour,
 * and not one decision about how anything looks.
 *
 * What it fixes is what makes a screen a plggstrap screen
 * whatever it is dressed in:
 *
 * - **The frame.** A sidebar pinned on the left; beside it
 *   a strip of pages that scrolls sideways.
 * - **A column.** Sidebar or page, it is a head over a
 *   body, and the body scrolls on its own.
 * - **Sharing.** The open pages divide the room right of
 *   the sidebar, up to what the window holds
 *   ({@link shareCss}); past that the strip scrolls and
 *   two controls step it.
 * - **A page.** What a page shows keeps the reading
 *   measure and stands in the middle of its column; a
 *   page that asks for two columns is a figure or a whole
 *   screen and takes the room.
 * - **A narrow window.** Below the `lg` breakpoint the
 *   sidebar is a drawer: off the left edge until a menu
 *   control in a bar above the strip brings it over the
 *   page, which a backdrop dims. The drawer's state is a
 *   hidden checkbox (no program needed) or an attribute a
 *   program sets. The strip shows a page at a time.
 * - **States.** The sidebar folds to a strip (where it is
 *   a column: from the `lg` breakpoint up). A sidebar
 *   group is a disclosure. A page can be arriving, leaving
 *   or replacing another — the system names each state and
 *   moves the layout; it does not say how long it takes.
 * - **Controls.** A field is a label over an input; a
 *   dialog is centred over the page; toasts stack in a
 *   corner.
 *
 * It contains no colour, no font, no border, no radius, no
 * padding and no duration. Those are an `Appearance`'s,
 * and a screen with this sheet alone is a correct, usable,
 * unstyled layout. Escape-safe (no `<`, `>`, `&`).
 */
export const systemCss = (
  theme: Theme,
  only: ReadonlyArray<KitPart> = kitParts,
): SoftStr => {
  const p = theme.prefix;
  const mvar = metricVar(theme);
  const inset = `--${p}-share-inset`;
  const min = `[data-${p}-shell-min]`;
  const M = `:is(${min} .${p}-shell,.${p}-shell${min})`;
  const side = `.${p}-shell-side`;
  const page = `.${p}-shell-page`;
  const group = `details.${p}-nav-group`;
  const car = `.${p}-carousel-prev,.${p}-carousel-next`;
  return (
    pickRows(
      [
        ["", "\n"],
        [
          "",
          `body{margin:0}
[hidden]{display:none!important}
.${p}-shell{position:relative;display:flex;flex-direction:column;height:100dvh;${inset}:${mvar("sidebar")}}
.${p}-shell *{box-sizing:border-box}
.${p}-shell .${p}-row{flex:1 1 auto;min-height:0;display:flex;align-items:stretch;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;scroll-padding-left:var(${inset})}
.${p}-shell .${p}-col{flex:none;display:flex;flex-direction:column;min-height:0;overflow:hidden}
.${p}-shell-head{flex:none;display:flex;align-items:center}
.${p}-shell-title{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${p}-shell-body{flex:1 1 auto;min-height:0;overflow:auto}
${side}{width:var(${inset});position:sticky;left:0;z-index:3}
${shellBrandSystemCss(theme)}
.${p}-shell-fold{display:inline-flex;margin-left:auto;flex:none;align-items:center;justify-content:center;cursor:pointer}
.${p}-shell-foot{flex:none;margin-top:auto;display:flex;align-items:center}
@media ${minWidth("lg")}{
${M}{${inset}:3rem}
${M} ${side} .${p}-shell-brand,${M} ${side} .${p}-shell-body{display:none}
${M} ${side} .${p}-shell-head{justify-content:center}
${M} .${p}-shell-fold{margin:0}
${M} .${p}-shell-foot{justify-content:center;flex-direction:column;gap:0.4rem}
}
.${p}-shell-rail{display:none;flex:0 0 ${mvar("rail")};width:${mvar("rail")};flex-direction:column;align-items:center;margin-left:auto;position:sticky;right:0}
.${p}-shell-rail-group,.${p}-shell-rail .${p}-chrome-links{display:flex;flex-direction:column;align-items:center}
.${p}-chrome-links{display:flex;align-items:center}
.${p}-chrome-link-mark{display:block;width:18px;height:18px}
.${p}-shell-bar .${p}-chrome-links{margin-left:auto}
.${p}-chrome-link{display:inline-flex;align-items:center}
.${p}-shell-rail .${p}-chrome-link-label{writing-mode:vertical-rl}
.${p}-doc-foot{text-align:center}
@media ${minWidth("lg")}{
.${p}-shell-rail{display:flex}
${M} ${side} :is(.${p}-shell-caption,.${p}-shell-side-link,.${p}-chrome-links){display:none}
}
.${p}-shell-menu{display:none}
.${p}-shell-bar{display:none;flex:none;align-items:center;z-index:${zValue("chrome")}}
.${p}-shell-menu-btn{display:inline-block;flex:none;width:22px;height:16px;cursor:pointer}
.${p}-shell-bar-brand{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${p}-shell-backdrop{display:none;position:fixed;inset:0;z-index:${zValue("backdrop")}}
@media ${maxWidth("lg")}{
.${p}-shell{${inset}:0px}
.${p}-shell-bar{display:flex}
.${p}-shell-fold{display:none}
${side}{position:fixed;top:0;left:0;z-index:${zValue("overlay")};height:100dvh;width:17rem;max-width:82vw;transform:translateX(-100%)}
.${p}-shell-menu:checked ~ .${p}-row ${side},.${p}-shell[data-${p}-shell-open] ${side}{transform:translateX(0)}
.${p}-shell-menu:checked ~ .${p}-shell-backdrop,.${p}-shell[data-${p}-shell-open] .${p}-shell-backdrop{display:block}
.${p}-shell .${p}-row{scroll-snap-type:x mandatory}
${page}{scroll-snap-align:start;scroll-snap-stop:always}
}
.${p}-shell .${p}-fold{flex:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
@keyframes ${p}-page-in{from{flex-grow:0;flex-basis:0;opacity:0}}
@keyframes ${p}-page-out{to{flex-grow:0;flex-basis:0;opacity:0;border-inline-width:0;margin-inline-end:calc(-1 * var(--${p}-exit-gap,0px))}}
@keyframes ${p}-page-swap{from{opacity:0}}
.${p}-share [data-${p}-leaving]{--${p}-exit-gap:var(--${p}-column-gap,0px)}
.${p}-shell [data-${p}-leaving],[data-${p}-column][data-${p}-leaving]{min-width:0;pointer-events:none;scroll-snap-align:none}
.${p}-figure-page{flex:1 0 0;min-width:min(28rem,100vw);align-self:stretch}
.${p}-figure-page .${p}-shell-head{align-items:baseline;overflow:hidden}
.${p}-figure-page .${p}-shell-title{flex:0 0 auto;max-width:65%}
.${p}-shell-note{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${p}-figure-page .${p}-shell-body{overflow:hidden;min-height:0}
.${p}-figure-page :is(.${p}-shell-body,main,.${p}-figure-body,.${p}-figure-body div:has([data-fill])){display:flex;flex-direction:column}
.${p}-figure-page :is(main,.${p}-figure-body,.${p}-figure-body div:has([data-fill])){flex:1;min-height:0}
.${p}-figure-body h1:first-child{display:none}
.${p}-figure-body [data-fill]{flex:1;min-height:0;overflow:hidden}
.${p}-doc{display:block;margin:0 auto;max-width:${mvar("measure")}}
.${p}-span-2 .${p}-doc{max-width:none}
.${p}-doc pre{overflow-x:auto}
.${p}-doc table{display:block;overflow-x:auto}
.${p}-doc img{max-width:100%}
.${p}-nav{display:block}
.${p}-nav-link,.${p}-nav-flat{display:block}
.${p}-nav-numbered{counter-reset:sample}
${group}{counter-reset:sample;interpolate-size:allow-keywords}
${group} summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;user-select:none}
${group} summary::-webkit-details-marker{display:none}
${group}::details-content,${group} details.${p}-nav-subgroup::details-content{block-size:0;overflow:clip}
${group}[open]::details-content,${group} details.${p}-nav-subgroup[open]::details-content{block-size:auto}
.${p}-nav-numbered .${p}-nav-link{counter-increment:sample}
.${p}-nav-numbered .${p}-nav-link::before{content:counter(sample,decimal-leading-zero);font-variant-numeric:tabular-nums;margin-right:1rem}
${car}{position:absolute;top:50%;z-index:${zValue("chrome")};display:flex;align-items:center;justify-content:center;cursor:pointer}
.${p}-carousel-prev[hidden],.${p}-carousel-next[hidden]{display:none}
.${p}-carousel-prev{left:calc(var(${inset},0px) + .6rem)}
.${p}-carousel-next{right:.6rem}
`,
        ],
        [
          "button",
          `.${p}-btn{display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.${p}-btn:disabled,.${p}-disabled{cursor:not-allowed}
.${p}-btn-corner{position:absolute;right:var(--corner-right,12px);bottom:var(--corner-bottom,12px);height:34px;margin:0}
.${p}-actions{display:flex;flex-wrap:wrap}
.${p}-actions-end{justify-content:flex-end}
`,
        ],
        [
          "form",
          `.${p}-form{display:flex;flex-direction:column}
.${p}-field{display:flex;flex-direction:column;min-width:0}
.${p}-field .${p}-input{box-sizing:border-box;width:100%;min-width:0}
.${p}-form[hidden],.${p}-field[hidden],.${p}-field-error[hidden],.${p}-actions[hidden]{display:none}
.${p}-check{flex-direction:row;align-items:center}
.${p}-fieldset{min-inline-size:0}
`,
        ],
        [
          "property",
          `.${p}-prop{display:grid;grid-template-columns:minmax(5.5rem,2fr) minmax(0,3fr);align-items:center}
.${p}-prop-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${p}-prop-control{min-width:0;display:flex;align-items:center}
.${p}-prop-control .${p}-input{flex:1 1 auto;width:100%;min-width:0}
.${p}-props-wrap .${p}-prop{align-items:start}
.${p}-props-wrap .${p}-prop-label{overflow:visible;white-space:normal}
.${p}-props-wrap .${p}-prop-control{white-space:pre-wrap;overflow-wrap:anywhere}
`,
        ],
        [
          "switch",
          `.${p}-switch{display:inline-flex;align-items:center;cursor:pointer}
.${p}-switch:disabled{cursor:not-allowed}
.${p}-switch-track{position:relative;display:block;flex:none;width:2.25rem;height:1.25rem}
.${p}-switch-thumb{position:absolute;top:50%;left:.2rem;width:.75rem;height:.75rem;margin-top:-.375rem}
.${p}-switch:is([aria-checked="true"],[aria-pressed="true"]) .${p}-switch-thumb{transform:translateX(1.05rem)}
.${p}-switch[aria-pressed="mixed"] .${p}-switch-thumb{transform:translateX(.525rem)}
`,
        ],
        [
          "dialog",
          `.${p}-modal{position:fixed;inset:0;z-index:${zValue("backdrop")}}
.${p}-backdrop{position:fixed;inset:0;z-index:${zValue("backdrop")}}
.${p}-dialog{position:fixed;z-index:${zValue("overlay")};top:50%;left:50%;transform:translate(-50%,-50%);width:min(26rem,90vw)}
.${p}-dialog-actions{display:flex;justify-content:flex-end}
dialog.${p}-dialog{right:auto;bottom:auto;margin:0;max-width:90vw}
`,
        ],
        [
          "toast",
          `.${p}-toaster{position:fixed;right:1rem;bottom:1rem;z-index:${zValue("overlay")};display:flex;flex-direction:column}
.${p}-toast{display:flex;align-items:center}
.${p}-toast-close{flex:none;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
`,
        ],
      ],
      only,
    ) +
    partsSystemCss(
      p,
      String(zValue("overlay")),
      only,
    ) +
    nativePaneSystemCss(p) +
    frameCss(p) +
    shareCss(theme)(shareOptions)
  );
};

const nativePaneSystemCss = (
  p: SoftStr,
): SoftStr => `
body:has([data-${p}-native-pane]:not(body * *)){display:flex;height:100dvh;margin:0;overflow:hidden}
body:has([data-${p}-native-pane]:not(body * *)) .${p}-shell:not(body * *){flex:1 1 0;min-width:0;height:100dvh;container-type:inline-size}
[data-${p}-native-pane] .${p}-shell-bar{display:flex;min-width:0}
[data-${p}-native-pane] .${p}-shell-bar-brand,[data-${p}-native-pane] .${p}-pane-hostname{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
[data-${p}-native-pane] .${p}-pane-actions{display:flex;flex-wrap:wrap}
[data-${p}-native-pane] .${p}-shell-head{display:flex}
[data-${p}-native-pane] .${p}-shell-page:not(.${p}-site-fill){width:min(100%,68ch)}
[data-${p}-native-pane] :is(.${p}-doc,.${p}-figure-body,.${p}-pane-fallback){min-width:0;overflow-wrap:anywhere}
[data-${p}-native-pane] :is(.${p}-doc,.${p}-figure-body) table{display:block;max-width:100%;overflow:auto}
[data-${p}-native-pane] .${p}-pane-fallback{width:100%}
body:has([data-${p}-native-pane]:not(body * *)) :is(.${p}-shell-backdrop,.${p}-carousel-prev,.${p}-carousel-next){position:absolute}
[data-${p}-pane-drawer] .${p}-row{--${p}-share-n:1;--${p}-share-inset:0px}
[data-${p}-pane-drawer] .${p}-shell-side{position:absolute;inset:3rem auto 0 0;height:calc(100% - 3rem);width:min(18rem,85%);transform:translateX(-100%);visibility:hidden}
[data-${p}-pane-drawer] .${p}-shell-menu-btn{display:inline-flex}
[data-${p}-pane-drawer] .${p}-shell-menu:checked~.${p}-row .${p}-shell-side{transform:translateX(0);visibility:visible}
[data-${p}-pane-drawer] .${p}-shell-menu:checked~.${p}-shell-backdrop{display:block;position:absolute}
.${p}-pane-switch{position:absolute;inset:auto 0 0;display:flex;justify-content:center;flex-wrap:wrap;z-index:70}
`;
