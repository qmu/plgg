import { motionVar } from "plggstrap/Style/model/motion";
import { type SoftStr } from "plgg";
import {
  languageMenuClass,
  languageToggleClass,
  languageListClass,
  languageOptionClass,
} from "plggstrap/Meta/model/classHooks";
import {
  type Html,
  details,
  summary,
  div,
  a,
  svg,
  path,
  circle,
  attr,
  class_,
  text,
} from "plgg-view";
import { colorVar } from "plggstrap/Style/model/token";
import { defaultTheme } from "plggstrap/Style/model/theme";

// Baked at module load against the default theme, like
// the theme toggle: the values resolve through the
// `--pm-*` variables at paint time.
const cvar = colorVar(defaultTheme);

/**
 * One language a page is offered in: its name in that
 * language, where this page lives in it, and whether it
 * is the one being read.
 */
export type LanguageOption = Readonly<{
  label: SoftStr;
  href: SoftStr;
  current: boolean;
}>;

/**
 * The language switch's props. `label` names the control
 * for assistive technology in the language being read;
 * `opens` says which way the list drops, since a switch
 * at the foot of a column has no room below it.
 */
export type LanguageMenuProps = Readonly<{
  label: SoftStr;
  options: ReadonlyArray<LanguageOption>;
  opens: "up" | "down";
}>;

const globe: Html<never, "svg"> = svg(
  [
    attr("viewBox", "0 0 24 24"),
    attr("fill", "none"),
    attr("stroke", "currentColor"),
    attr("stroke-width", "2"),
    attr("stroke-linecap", "round"),
    attr("stroke-linejoin", "round"),
    attr("aria-hidden", "true"),
  ],
  [
    circle(
      [
        attr("cx", "12"),
        attr("cy", "12"),
        attr("r", "10"),
      ],
      [],
    ),
    path([attr("d", "M2 12h20")], []),
    path(
      [
        attr(
          "d",
          "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z",
        ),
      ],
      [],
    ),
  ],
);

const option = (
  o: LanguageOption,
): Html<never, "a"> =>
  a(
    [
      attr("href", o.href),
      class_(languageOptionClass),
      ...(o.current
        ? [attr("aria-current", "true")]
        : []),
    ],
    [text(o.label)],
  );

/**
 * The language switch: a globe that lets down the
 * languages a page is offered in, each linking to this
 * page in that language. Static — a native disclosure,
 * so it opens with no script and renders on a site with
 * no plgg-view runtime. The globe is a shape, not a
 * word, so it reads the same in every language.
 */
export const languageMenu = (
  props: LanguageMenuProps,
): Html<never, "details"> =>
  details(
    [
      class_(languageMenuClass),
      attr("data-opens", props.opens),
    ],
    [
      summary(
        [
          class_(languageToggleClass),
          attr("aria-label", props.label),
        ],
        [globe],
      ),
      div(
        [
          class_(languageListClass),
          attr("role", "menu"),
        ],
        props.options.map(option),
      ),
    ],
  );

export {
  languageMenuClass,
  languageToggleClass,
  languageListClass,
  languageOptionClass,
};

const menu = `.${languageMenuClass}`;
const toggle = `.${languageToggleClass}`;
const list = `.${languageListClass}`;
const item = `.${languageOptionClass}`;

/**
 * The switch's chrome as one escape-safe CSS body, sized
 * and drawn like the theme toggle it sits beside: a
 * round control, the list a bordered card on `surface`
 * (its corners follow the appearance),
 * the current language in bold. Composed into the kit's
 * appearance half.
 */
export const languageMenuCss: SoftStr =
  `${menu}{position:relative;display:inline-flex}` +
  `${toggle}{display:inline-flex;align-items:center;` +
  `justify-content:center;width:2rem;height:2rem;` +
  `border:0;border-radius:var(--${defaultTheme.prefix}-radius);background:none;` +
  `color:${cvar("text")};cursor:pointer;list-style:none;` +
  `transition:background-color ${motionVar()("quick")} ${motionVar()("ease")}}` +
  `${toggle}::-webkit-details-marker{display:none}` +
  `${toggle}:hover,${menu}[open] ${toggle}{background:color-mix(in srgb,${cvar("text")} 7%,transparent)}` +
  `${toggle}:focus-visible{outline:1.5px solid ` +
  `${cvar("text")};outline-offset:2px}` +
  `${toggle} svg{display:block;width:18px;height:18px}` +
  `${list}{position:absolute;z-index:60;` +
  `min-width:max-content;padding:.2rem;display:flex;` +
  `flex-direction:column;gap:0;` +
  `background:${cvar("surface")};` +
  `border:1px solid ${cvar("border")};border-radius:var(--${defaultTheme.prefix}-radius);` +
  `box-shadow:0 .2rem .65rem color-mix(in srgb,${cvar("text")} 12%,transparent)}` +
  `${menu}[data-opens="down"] ${list}{` +
  `top:calc(100% + 4px);right:0}` +
  `${menu}[data-opens="up"] ${list}{` +
  `bottom:calc(100% + 4px);left:0}` +
  `${item}{display:block;padding:.3rem .6rem;` +
  `border-radius:var(--${defaultTheme.prefix}-radius);font-size:.8125rem;line-height:1.35;` +
  `white-space:nowrap;color:${cvar("text")};` +
  `text-decoration:none}` +
  `${item}:hover,${item}:focus-visible{` +
  `background:color-mix(in srgb,${cvar("text")} 7%,transparent);` +
  `color:${cvar("text")};outline:0}` +
  `${item}[aria-current]{background:color-mix(in srgb,${cvar("text")} 12%,transparent)}`;
