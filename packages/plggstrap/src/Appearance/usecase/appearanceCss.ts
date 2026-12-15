import { type SoftStr } from "plgg";
import {
  type KitPart,
  kitParts,
  pickRows,
} from "plggstrap/Meta/model/parts";
import { type Theme } from "plggstrap/Style/model/theme";
import { colorVar } from "plggstrap/Style/model/token";
import { typesetInkCss } from "plggstrap/Style/model/typesetting";
import { themeToggleClass } from "plggstrap/Component/usecase/themeToggle";
import {
  languageToggleClass,
  languageListClass,
} from "plggstrap/Meta/model/classHooks";
import { partsAppearanceCss } from "plggstrap/Component/usecase/partsCss";
import { shellBrandAppearanceCss } from "plggstrap/Appearance/usecase/shellBrandCss";
import { shareAppearanceCss } from "plggstrap/Style/usecase/shareCss";
import {
  type Appearance,
  type Mark,
} from "plggstrap/Appearance/model/appearance";

/**
 * AN APPEARANCE AS RULES: every visual decision of the UI
 * system's parts, read from one {@link Appearance} value.
 *
 * The other half of `systemCss`, and deliberately its
 * complement: this sheet positions nothing and sizes no
 * layout — it only dresses what the system has already
 * laid out. Swap the appearance and the same markup, in
 * the same places, behaving the same way, looks like
 * another product.
 *
 * Nothing here is a constant of the framework. A colour is
 * a role resolved through the palette; a width, a radius,
 * a duration, a font is the appearance's. The few literal
 * lengths that remain are proportions of the type (an
 * icon's box, a chevron's arms), not taste.
 *
 * Escape-safe (no `<`, `>`, `&`).
 */
export const appearanceCss =
  (theme: Theme) =>
  (
    a: Appearance,
    only: ReadonlyArray<KitPart> = kitParts,
  ): SoftStr => {
    const p = theme.prefix;
    const cvar = colorVar(theme);
    const text = cvar("text");
    const surface = cvar("surface");
    const muted = cvar("muted");
    const danger = cvar("danger-base");
    const rule = `${a.ruleWidth} solid ${cvar(a.rule)}`;
    const hair = `${a.ruleWidth} solid ${cvar(a.hairline)}`;
    const frame = rule;
    const mark = (m: Mark): SoftStr =>
      `background:${cvar(m.fill)};color:${cvar(m.ink)}`;
    const quick = (
      ...props: SoftStr[]
    ): SoftStr =>
      `transition:${props.map((x) => `${x} ${a.quick} ${a.fade}`).join(",")}`;
    const min = `[data-${p}-shell-min]`;
    const M = `:is(${min} .${p}-shell,.${p}-shell${min})`;
    const side = `.${p}-shell-side`;
    const page = `.${p}-shell-page`;
    const leaving = `:is(.${p}-shell ${page}${page},.${p}-shell ${side},[data-${p}-column])[data-${p}-leaving]`;
    const doc = `.${p}-doc`;
    const group = `details.${p}-nav-group`;
    const link = `.${p}-nav-link`;
    const car = `.${p}-carousel-prev,.${p}-carousel-next`;
    const carEach = (s: SoftStr): SoftStr =>
      `.${p}-carousel-prev${s},.${p}-carousel-next${s}`;
    const tones = [
      "success",
      "danger",
      "warning",
      "info",
    ] satisfies ReadonlyArray<
      "success" | "danger" | "warning" | "info"
    >;
    return pickRows(
      [
        ["", "\n"],
        [
          "",
          `:root{--${p}-radius:${a.radius};--${p}-motion-quick:${a.quick};--${p}-motion-arrive:${a.arrive};--${p}-motion-leave:${a.leave};--${p}-motion-swap:${a.swap};--${p}-motion-ease:${a.ease};--${p}-motion-fade:${a.fade};--${p}-motion-exit:${a.exit}}
.${p}-shell :is(h1,h2,h3,h4,h5,h6,th,b,strong,dt,legend,optgroup){font-weight:400}
:where(.${p}-shell,.${p}-shell *):focus-visible{outline:1.5px solid ${text};outline-offset:2px}
.${p}-shell{--${p}-line:color-mix(in srgb,${cvar("primary-border")} 40%,${surface})}
.${p}-shell *{--${p}-primary-border:var(--${p}-line);--${p}-border:var(--${p}-line)}
.${p}-shell{background:${surface};color:${text};font-family:${a.font};font-size:${a.size};line-height:${a.leading};-webkit-font-smoothing:antialiased}
.${p}-shell .${p}-col{background:${surface};border-right:${frame}}
.${p}-shell .${p}-col:last-child{border-right-color:transparent}
.${p}-shell-head{gap:.5rem;height:${a.head};padding:0 .5rem 0 ${a.gutter};border-bottom:${frame};font-size:.875rem;line-height:1.25rem;font-weight:400}
.${p}-shell-body{scroll-behavior:smooth}
${side}{transition:width ${a.arrive} ${a.ease}}
${side} .${p}-shell-body{font-size:.875rem}
${page} .${p}-shell-body{padding:${a.page}}
${shellBrandAppearanceCss(theme)(a)}
${shareAppearanceCss(theme)}
.${p}-shell-fold{width:1.9rem;height:1.9rem;padding:0;border:0;border-radius:${a.radius};background:none;color:${text};${quick("background-color", "color")}}
.${p}-shell-fold:hover,.${p}-shell-fold:focus-visible{${mark(a.press)};outline:0}
.${p}-shell-fold span{position:relative;display:block;width:1rem;height:.8rem;border:1.5px solid currentColor}
.${p}-shell-fold span::before{content:"";position:absolute;top:0;bottom:0;left:.25rem;border-left:1.5px solid currentColor}
.${p}-shell-foot{gap:.5rem;padding:.6rem ${a.gutter};border-top:${rule}}
${M} ${side} .${p}-shell-head{padding:0}
.${p}-figure-page .${p}-shell-head{gap:1rem;padding-top:.75rem}
${page}.${p}-figure-page .${p}-shell-body{padding:0}
.${p}-shell-note{font-weight:400;color:${muted}}
.${p}-shell-rail{padding:.5rem 0 .75rem;background:${surface};border-left:${rule}}
.${p}-shell-rail-group{gap:.5rem}
.${p}-chrome-links{gap:.4rem}
.${p}-chrome-link{padding:.25rem .4rem;font-size:.8rem;color:${muted};text-decoration:none;${quick("background-color")}}
.${p}-chrome-link:hover,.${p}-chrome-link:focus-visible{${mark(a.press)};text-decoration:none}
.${p}-shell-rail .${p}-chrome-link-label{letter-spacing:.02em}
.${p}-shell-caption,.${p}-shell-side-link{padding:.75rem ${a.gutter};font-size:.8rem}
.${p}-shell-caption{margin:0;color:${muted}}
.${p}-shell-side-link{border-top:${rule}}
.${p}-doc-foot{margin-top:2rem;padding:1.25rem 0}
.${p}-doc-foot p{margin:0;font-size:13px;color:${muted}}
${M} .${p}-shell-foot{padding:.6rem 0}
.${p}-shell-bar{gap:.6rem;height:${a.head};padding:0 1rem;background:${surface};border-bottom:${frame}}
.${p}-shell-menu-btn{border:0;padding:0;color:${text};background-color:transparent;background-image:linear-gradient(currentColor,currentColor),linear-gradient(currentColor,currentColor),linear-gradient(currentColor,currentColor);background-size:100% 2px;background-position:0 1px,0 7px,0 13px;background-repeat:no-repeat}
.${p}-shell-bar-brand{padding:.1rem .4rem;border-radius:${a.radius};font-size:1rem;font-weight:400;color:${text};text-decoration:none}
.${p}-shell-bar-brand:focus-visible{outline:${rule};outline-offset:-1px}
.${p}-shell-bar-brand[aria-current]{${mark(a.current)}}
.${p}-shell-backdrop{background:rgba(0,0,0,.4)}
@media (max-width:1023px){${side}{transition:transform ${a.leave} ${a.ease}}}
.${p}-shell .${p}-fold{width:1.75rem;height:1.75rem;border:0;border-radius:${a.radius};background:none;color:${muted};font:inherit;font-size:1.1rem;line-height:1;text-decoration:none}
.${p}-shell .${p}-fold:hover,.${p}-shell .${p}-fold:focus-visible{${mark(a.press)};outline:0}
${page} ~ ${page}{animation:${p}-page-in ${a.arrive} ${a.ease}}
.${p}-shell ${page}${page}[data-${p}-replacing]{animation:${p}-page-swap ${a.swap} ${a.ease}}
${leaving}{animation:${p}-page-out ${a.leave} ${a.ease} forwards}
${typesetInkCss(doc, {
  text,
  muted,
  rule,
  hair,
  wash: cvar("surface-2"),
  surface,
  mono: a.mono,
  radius: a.radius,
})}
${doc} a{color:${text};text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;font-weight:400;padding:.08rem .25em;margin-inline:.05em;border-radius:${a.radius};${quick("background-color", "color")}}
${doc} a:hover,${doc} a:focus-visible{${mark(a.press)};text-decoration:none;outline:0;box-decoration-break:clone;-webkit-box-decoration-break:clone}
${doc} a[data-${p}-opened]{background:color-mix(in srgb,${text} 82%,${surface});color:${surface};text-decoration:none}
${doc} a.${p}-docpager-link:is(:hover,:focus-visible){background:color-mix(in srgb,${text} 5%,transparent);color:${text}}
${doc} a.${p}-docpager-link[data-${p}-opened]{background:color-mix(in srgb,${text} 82%,${surface});color:${surface}}
${doc} a.${p}-docpager-link[data-${p}-opened] *{color:inherit}
${doc} mark{${mark(a.current)};padding:.1em .25em;border-radius:${a.radius};box-decoration-break:clone;-webkit-box-decoration-break:clone;scroll-margin-top:1rem}
${doc} a:hover code,${doc} a:focus-visible code,${doc} a[data-${p}-opened] code{color:inherit;background:none;border-color:transparent}
.${p}-callout{margin:1.25rem 0;padding:.75rem 1rem;border:${a.ruleWidth} solid transparent;border-radius:${a.radius};font-size:.875rem;line-height:1.625}
.${p}-callout-title{font-weight:400;margin:0 0 .35rem}
.${p}-callout p{margin:.35rem 0}
.${p}-callout-info,.${p}-callout-note{background:${surface};border-color:${cvar(a.rule)};color:${text}}
.${p}-callout-tip{background:${cvar("success-surface")};border-color:${cvar("success-border")};color:${cvar("success-text")}}
.${p}-callout-warning{background:${cvar("warning-surface")};border-color:${cvar("warning-border")};color:${cvar("warning-text")}}
.${p}-callout-danger{background:${cvar("danger-surface")};border-color:${cvar("danger-border")};color:${cvar("danger-text")}}
.${themeToggleClass},.${languageToggleClass}{border-radius:${a.radius};border:${hair}}
.${themeToggleClass}:hover,.${languageToggleClass}:hover{border-color:${cvar(a.rule)}}
.${themeToggleClass}:focus-visible,.${languageToggleClass}:focus-visible{outline:${rule};outline-offset:2px}
.${languageListClass}{border-radius:${a.radius};border:${hair}}
.${p}-nav{padding-block:.75rem 1rem}
.${p}-nav-group{margin:0}
.${p}-nav-group-title{padding:.55rem ${a.gutter};font-size:.875rem;line-height:1.5;font-weight:400;color:${text}}
${link}{position:relative;padding:.62rem ${a.gutter};font-size:.875rem;line-height:1.5;color:${muted};text-decoration:none;${quick("color")}}
${link}:hover{color:${text};text-decoration:none}
${link}:focus-visible{outline:0}
${link}:focus-visible .${p}-nav-label{outline:${rule};outline-offset:-1px}
.${p}-nav-label{display:inline-block;padding:.08rem .4rem;margin-inline:-.4rem;border-radius:${a.radius};${quick("background-color", "color")}}
${link}:hover .${p}-nav-label{background:color-mix(in srgb,${text} 7%,transparent)}
${link}[aria-current]{color:${text}}
${link}[aria-current] .${p}-nav-label{background:${text};color:${surface};font-weight:400}
.${p}-nav-flat{padding:.62rem ${a.gutter};font-size:.875rem;line-height:1.5;color:${muted}}
.${p}-nav-subgroup{margin:0}
.${p}-nav-subgroup-title{position:relative;padding:.62rem ${a.gutter};font-size:.875rem;line-height:1.5;font-weight:400;color:${text}}
${group} summary{justify-content:flex-start;gap:.6rem;padding:.62rem ${a.gutter};border-radius:0;${quick("color")}}
${group} summary::after{content:"";order:-1;flex:none;width:.42rem;height:.42rem;margin-inline:.12rem 0;border-right:1.5px solid ${muted};border-bottom:1.5px solid ${muted};transform:translateY(0) rotate(-45deg);transition:transform ${a.quick} ${a.ease}}
${group}[open] summary::after{transform:translateY(-.1rem) rotate(45deg)}
${group} details.${p}-nav-subgroup:not([open]) summary.${p}-nav-subgroup-head::after{transform:translateY(0) rotate(-45deg)}
/* a nested toggle: the outer line runs past it and a
   branch turns toward its chevron - square through, a
   rounded corner where the line ends or the trail turns -
   stopping short of the chevron, whose children's line
   starts just below it */
.${p}-nav-group .${p}-nav-subgroup::before{content:"";position:absolute;left:calc(${a.gutter} + .37rem);top:0;bottom:0;border-left:1px solid color-mix(in srgb,${text} 16%,${surface})}
.${p}-nav-group .${p}-nav-subgroup:is(:last-child,:has([aria-current="page"]))::before{top:1.05rem}
.${p}-nav-group .${p}-nav-subgroup:last-child::before{content:none}
${group} summary.${p}-nav-subgroup-head{position:relative;gap:.55rem;padding:.32rem ${a.gutter} .32rem calc(${a.gutter} + 1.26rem)}
${group} summary.${p}-nav-subgroup-head::before{content:"";position:absolute;left:calc(${a.gutter} + .37rem + 1px);top:50%;width:calc(.39rem - 1px);transition:width ${a.quick} ${a.ease};border-top:1px solid color-mix(in srgb,${text} 16%,${surface})}
${group} details.${p}-nav-subgroup:is(:last-child,:has([aria-current="page"])) summary.${p}-nav-subgroup-head::before{left:calc(${a.gutter} + .37rem);top:0;bottom:50%;width:.39rem;border-top:0;border-left:1px solid color-mix(in srgb,${text} 16%,${surface});border-bottom:1px solid color-mix(in srgb,${text} 16%,${surface});border-bottom-left-radius:.4rem}
${group} details.${p}-nav-subgroup:has([aria-current="page"]) summary.${p}-nav-subgroup-head::before{border-color:${text}}
${group} summary.${p}-nav-subgroup-head::after{margin:0}
/* the children's line starts 5px under the open chevron;
   drawn by the group itself, since its contents clip */
${group} details.${p}-nav-subgroup[open]::after{content:"";position:absolute;left:calc(${a.gutter} + 1.47rem);top:1.74rem;height:.59rem;border-left:1px solid color-mix(in srgb,${text} 16%,${surface})}
${group} details.${p}-nav-subgroup[open]:has([aria-current="page"])::after{border-left-color:${text}}
/* the same 5px gap to the chevron's ink on both sides: a
   closed chevron (pointing right) starts further in, so
   its branch reaches further */
${group} details.${p}-nav-subgroup:not([open]) summary.${p}-nav-subgroup-head::before{width:calc(.75rem - 1px)}
${group} details.${p}-nav-subgroup:not([open]):is(:last-child,:has([aria-current="page"])) summary.${p}-nav-subgroup-head::before{width:.75rem}
${group} summary:hover{color:${text}}
${group} summary:hover .${p}-nav-label{background:color-mix(in srgb,${text} 7%,transparent)}
${group} summary:focus-visible{outline:0}
${group} summary:focus-visible .${p}-nav-label{outline:${rule};outline-offset:-1px}
${group} summary:active{opacity:.8}
${group}::details-content,${group} details.${p}-nav-subgroup::details-content{transition:block-size ${a.leave} ${a.ease},content-visibility ${a.leave} allow-discrete}
${group}[open]::details-content{padding-bottom:0}
.${p}-nav-group :is(${link},.${p}-nav-flat,.${p}-nav-subgroup-title){padding-top:.32rem;padding-bottom:.32rem}
.${p}-nav-group :is(${link},.${p}-nav-flat,.${p}-nav-subgroup-title){position:relative;padding-left:calc(${a.gutter} + 1.85rem)}
.${p}-nav-group :is(${link},.${p}-nav-flat,.${p}-nav-subgroup-title)::before{content:"";position:absolute;left:calc(${a.gutter} + .37rem);top:0;bottom:0;border-left:1px solid color-mix(in srgb,${text} 16%,${surface})}
.${p}-nav-group :is(${link},.${p}-nav-flat,.${p}-nav-subgroup-title)::after{content:"";position:absolute;left:calc(${a.gutter} + .37rem + 1px);top:50%;width:calc(.7rem - 1px);border-top:1px solid color-mix(in srgb,${text} 16%,${surface})}
.${p}-nav-group :is(${link},.${p}-nav-flat,.${p}-nav-subgroup-title):last-child::before{bottom:50%;width:.7rem;border-bottom:1px solid color-mix(in srgb,${text} 16%,${surface});border-bottom-left-radius:.4rem}
.${p}-nav-group :is(${link},.${p}-nav-flat,.${p}-nav-subgroup-title):last-child::after{content:none}
.${p}-nav-group ${link}:is(:has(~ ${link}[aria-current="page"]),:has(~ .${p}-nav-subgroup [aria-current="page"]))::before{border-left-color:${text}}
.${p}-nav-group ${link}[aria-current="page"]:not(:last-child)::before{bottom:50%;width:.7rem;border-left-color:${text};border-bottom:1px solid ${text};border-bottom-left-radius:.4rem}
.${p}-nav-group ${link}[aria-current="page"]:not(:last-child)::after{left:calc(${a.gutter} + .37rem);top:50%;bottom:0;width:0;border-top:0;border-left:1px solid color-mix(in srgb,${text} 16%,${surface})}
.${p}-nav-group ${link}[aria-current="page"]:last-child::before{border-left-color:${text};border-bottom-color:${text}}
.${p}-nav-group .${p}-nav-subgroup{position:relative}
.${p}-nav-group .${p}-nav-subgroup ${link}:not(:first-child){padding-left:calc(${a.gutter} + 2.95rem)}
.${p}-nav-group .${p}-nav-subgroup ${link}:not(:first-child)::before{left:calc(${a.gutter} + 1.47rem)}
.${p}-nav-group .${p}-nav-subgroup ${link}:not(:first-child)::after{left:calc(${a.gutter} + 1.47rem + 1px)}
.${p}-nav-group .${p}-nav-subgroup ${link}[aria-current="page"]:not(:first-child):not(:last-child)::after{left:calc(${a.gutter} + 1.47rem)}
${group} summary:is(:has(~ ${link}[aria-current="page"]),:has(~ .${p}-nav-subgroup [aria-current="page"])){color:${text}}
${group} summary:is(:has(~ ${link}[aria-current="page"]),:has(~ .${p}-nav-subgroup [aria-current="page"]))::after{border-color:${text}}
${car}{width:2.25rem;height:2.25rem;margin-top:-1.125rem;padding:0;border:${rule};border-radius:50%;background:${surface};color:${text};box-shadow:${a.elevation};${quick("background-color", "color")}}
${carEach("::before")}{content:"";width:.5rem;height:.5rem;border-top:1.5px solid currentColor;border-right:1.5px solid currentColor}
.${p}-carousel-prev::before{transform:translateX(.12rem) rotate(-135deg)}
.${p}-carousel-next::before{transform:translateX(-.12rem) rotate(45deg)}
${carEach(":hover")},${carEach(":focus-visible")}{${mark(a.press)};outline:0}
`,
        ],
        [
          "button",
          `.${p}-btn{gap:.4rem;min-height:2.1rem;padding:.35rem .9rem;border:${rule};border-radius:${a.radius};background:${surface};color:${text};font:inherit;font-size:.875rem;font-weight:400;line-height:1.25rem;${quick("background-color", "color", "opacity")}}
.${p}-btn:hover:not(:disabled),.${p}-btn:focus-visible{${mark(a.press)};outline:0}
.${p}-btn-primary{background:${cvar("primary-base")};color:${surface};border-color:${cvar("primary-base")}}
.${p}-btn-primary:hover:not(:disabled),.${p}-btn-primary:focus-visible{opacity:.82;background:${cvar("primary-base")};color:${surface}}
.${p}-btn-outline{background:transparent;color:${cvar("primary-text")};border-color:${cvar("primary-text")}}
.${p}-btn-outline:hover:not(:disabled),.${p}-btn-outline:focus-visible{background:${cvar("primary-text")};color:${surface}}
.${p}-btn-link{min-height:0;padding:0 .4rem;border:0;background:none;color:${cvar("primary-text")};text-decoration:underline;text-underline-offset:3px}
.${p}-btn-link:hover:not(:disabled),.${p}-btn-link:focus-visible{background:color-mix(in srgb,currentColor 12%,transparent);color:${cvar("primary-text")};text-decoration:none}
.${p}-btn-danger{border-color:${danger};color:${danger}}
.${p}-btn-danger:hover:not(:disabled),.${p}-btn-danger:focus-visible{background:${danger};color:${surface};border-color:${danger}}
.${p}-btn:disabled,.${p}-disabled{opacity:.45}
.${p}-actions{gap:.5rem;margin-top:.9rem}
`,
        ],
        [
          "form",
          `.${p}-form{gap:.25rem;max-width:26rem}
.${p}-fields{margin:.5rem 0}
.${p}-field{margin:.55rem 0;gap:.3rem}
.${p}-check{gap:.55rem}
.${p}-field-label{font-size:.8125rem;font-weight:400;color:${text}}
.${p}-input{padding:.45rem .6rem;border:${rule};border-radius:${a.radius};background:${surface};color:${text};font:inherit;font-size:.875rem;line-height:1.4;transition:box-shadow ${a.quick} ${a.fade}}
.${p}-input:focus,.${p}-input:focus-visible{outline:0;box-shadow:inset 0 0 0 1px ${cvar(a.rule)}}
.${p}-input::placeholder{color:${muted}}
.${p}-input[aria-invalid="true"]{border-color:${cvar("danger-border")}}
.${p}-checkbox{width:1rem;height:1rem;margin:0;accent-color:${cvar("primary-base")}}
.${p}-field-required{color:${cvar("danger-border")}}
.${p}-fieldset{margin:.6rem 0;padding:.5rem .75rem;border:${rule};border-radius:${a.radius}}
.${p}-field-error,.${p}-error{color:${cvar("danger-text")};font-size:.8125rem}
.${p}-hint{color:${muted};font-size:.8125rem}
select.${p}-input{appearance:none;padding-right:1.9rem;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - .95rem) 50%,calc(100% - .65rem) 50%;background-size:.3rem .3rem;background-repeat:no-repeat;cursor:pointer}
.${p}-input:disabled{opacity:.45}
`,
        ],
        [
          "property",
          `.${p}-props{border-top:${hair}}
.${p}-prop{column-gap:.75rem;min-height:2.5rem;padding:.3rem ${a.gutter};border-bottom:${hair}}
.${p}-prop-label{font-size:.8125rem;line-height:1.3;color:${text}}
.${p}-prop-control .${p}-input{padding:.3rem .55rem;font-size:.8125rem}
.${p}-prop-control select.${p}-input{padding-right:1.7rem}
.${p}-prop-control{gap:.4rem}
.${p}-props .${p}-btn{min-height:0;padding:.3rem .55rem;font-size:.8125rem;font-weight:400}
`,
        ],
        [
          "button",
          `.${p}-btn[aria-pressed="true"]{${mark(a.current)}}
`,
        ],
        [
          "switch",
          `.${p}-switch{gap:.55rem;padding:0;border:0;background:none;color:${text};font:inherit;font-size:.8125rem;line-height:1.3}
.${p}-switch-track{border:${rule};border-radius:${a.radius === "0" ? "0" : "999px"};background:${surface};${quick("background-color", "border-color")}}
.${p}-switch-thumb{border-radius:${a.radius === "0" ? "0" : "50%"};background:${text};transition:transform ${a.quick} ${a.ease},background-color ${a.quick} ${a.fade}}
.${p}-switch:is([aria-checked="true"],[aria-pressed="true"]) .${p}-switch-track{background:${cvar("primary-base")};border-color:${cvar("primary-base")}}
.${p}-switch:is([aria-checked="true"],[aria-pressed="true"]) .${p}-switch-thumb{background:${surface}}
.${p}-switch[aria-pressed="mixed"] .${p}-switch-thumb{background:${muted}}
.${p}-switch:focus-visible{outline:0}
.${p}-switch:focus-visible .${p}-switch-track{box-shadow:0 0 0 2px ${surface},0 0 0 3px ${cvar(a.rule)}}
.${p}-switch:disabled{opacity:.45}
`,
        ],
        [
          "dialog",
          `.${p}-backdrop{background:rgba(0,0,0,.45)}
.${p}-dialog{padding:1.25rem 1.4rem;background:${surface};color:${text};border:${rule};border-radius:${a.radius};box-shadow:${a.elevation}}
.${p}-dialog-title{margin:0 0 .5rem;font-size:1rem;font-weight:400}
.${p}-dialog-actions{gap:.5rem;margin-top:1.1rem}
.${p}-dialog::backdrop{background:rgb(0 0 0 / .25)}
`,
        ],
        [
          "toast",
          `.${p}-toaster{gap:.5rem}
.${p}-toast{gap:.9rem;padding:.55rem .6rem .55rem .9rem;border:${rule};border-radius:${a.radius};background:${surface};color:${text};font-size:.875rem;box-shadow:${a.elevation}}
`,
        ],
        [
          "",
          `${tones
            .map(
              (name): SoftStr =>
                `.${p}-toast-${name}{background:${cvar(`${name}-surface`)};color:${cvar(`${name}-text`)};border-color:${cvar(`${name}-border`)}}`,
            )
            .join("\n")}
`,
        ],
        [
          "toast",
          `.${p}-toast-close{width:1.6rem;height:1.6rem;padding:0;border:0;border-radius:${a.radius};background:none;color:inherit;font-size:1.05rem;line-height:1;${quick("background-color", "color")}}
.${p}-toast-close:hover,.${p}-toast-close:focus-visible{background:currentColor;outline:0}
`,
        ],
        [
          "",
          `${partsAppearanceCss(
            {
              p,
              text,
              surface,
              muted,
              wash: cvar("surface-2"),
              rule,
              hair,
              radius: a.radius,
              round:
                a.radius === "0" ? "0" : "999px",
              mono: a.mono,
              elevation: a.elevation,
              quick: a.quick,
              ease: a.ease,
              fade: a.fade,
              current: mark(a.current),
              press: mark(a.press),
              hover: mark(a.hover),
              danger,
              tone: (
                name: SoftStr,
                part: SoftStr,
              ) => `var(--${p}-${name}-${part})`,
              tones,
            },
            only,
          )}
@media (max-width:959px){${page} .${p}-shell-body{padding:1.25rem 1.25rem 3rem}}
.${p}-pane-switch{background:${surface};color:${text};border-top:${hair};padding:.25rem}
[data-${p}-native-pane]{background:${surface};color:${text}}
[data-${p}-native-pane] .${p}-pane-fallback .${p}-shell-body{padding:1.25rem}
[data-${p}-native-pane] .${p}-pane-hostname{color:${muted};font-size:.8em}
[data-${p}-native-pane] .${p}-pane-callout{border-inline-start:${frame};padding-inline-start:1em}
[data-${p}-native-pane] .${p}-pane-callout-tip{border-color:${cvar("success-base")}}
[data-${p}-native-pane] .${p}-pane-callout-warning{border-color:${cvar("warning-base")}}
[data-${p}-native-pane] .${p}-pane-callout-danger{border-color:${danger}}
@media (prefers-reduced-motion:reduce){${side},.${p}-shell-brand,.${p}-shell-fold,${doc} a,${group} summary,${group} summary::after,${group}::details-content,${group} details.${p}-nav-subgroup::details-content,${group} ${link},${car},.${p}-chrome-link,.${p}-btn,.${p}-input,.${p}-switch-track,.${p}-switch-thumb{transition:none}${page} ~ ${page},.${p}-shell ${page}${page}[data-${p}-replacing],${leaving}{animation:none}}
`,
        ],
      ],
      only,
    );
  };
