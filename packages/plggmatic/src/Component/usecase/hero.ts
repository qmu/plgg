import { type SoftStr } from "plgg";
import {
  heroClass,
  heroNameClass,
  heroTaglineClass,
  heroTextClass,
  heroActionsClass,
  heroActionClass,
  heroActionPrimaryClass,
  heroInstallClass,
} from "plggmatic/Meta/model/classHooks";
import {
  type Html,
  section,
  h1,
  p,
  div,
  a,
  code,
  attr,
  class_,
  text,
} from "plgg-view";
import { colorVar } from "plggmatic/Style/model/token";
import {
  motionVar,
  fadeOf,
} from "plggmatic/Style/model/motion";
import { defaultTheme } from "plggmatic/Style/model/theme";

const cvar = colorVar(defaultTheme);
const fade = fadeOf(motionVar(defaultTheme));

/** One call to action under a hero. */
export type HeroAction = Readonly<{
  label: SoftStr;
  href: SoftStr;
  primary: boolean;
}>;

/**
 * A product page's opening: the product's name, one line
 * saying what it is, a short paragraph, the calls to
 * action, and the install command. Everything but the
 * name and the line may be left out.
 */
export type HeroProps = Readonly<{
  name: SoftStr;
  tagline: SoftStr;
  text: ReadonlyArray<SoftStr>;
  actions: ReadonlyArray<HeroAction>;
  install: ReadonlyArray<SoftStr>;
}>;

const action = (
  item: HeroAction,
): Html<never, "a"> =>
  a(
    [
      attr("href", item.href),
      class_(
        item.primary
          ? heroActionClass +
              " " +
              heroActionPrimaryClass
          : heroActionClass,
      ),
    ],
    [text(item.label)],
  );

/**
 * The opening of a product page, set at display size so
 * the page says what the product is before anything
 * else. Static markup: no runtime needed.
 */
export const hero = (
  props: HeroProps,
): Html<never, "section"> =>
  section(
    [class_(heroClass)],
    [
      h1(
        [class_(heroNameClass)],
        [text(props.name)],
      ),
      p(
        [class_(heroTaglineClass)],
        [text(props.tagline)],
      ),
      ...props.text.map((t: SoftStr) =>
        p([class_(heroTextClass)], [text(t)]),
      ),
      ...(props.actions.length > 0
        ? [
            div(
              [class_(heroActionsClass)],
              props.actions.map(action),
            ),
          ]
        : []),
      ...props.install.map((cmd: SoftStr) =>
        p(
          [class_(heroInstallClass)],
          [code([], [text(cmd)])],
        ),
      ),
    ],
  );

export {
  heroClass,
  heroNameClass,
  heroTaglineClass,
  heroTextClass,
  heroActionsClass,
  heroActionClass,
  heroActionPrimaryClass,
  heroInstallClass,
};

const box = `.${heroClass}`;
// Doubled up with the hero's own class so a document's
// link colours and underline cannot reach the buttons.
const btn = `${box} a.${heroActionClass}`;

/**
 * The hero's type and spacing as one escape-safe CSS
 * body: a display-size name, a large line under it, the
 * paragraph at reading size in the muted ink, buttons
 * that read as buttons, and the install command in a
 * bordered strip. Corners follow the appearance.
 */
export const heroCss: SoftStr =
  // on the document grid: a 28px line, distances in
  // whole 14px halves, the text on the 38em measure
  `${box}{padding:56px 0 42px;` +
  `margin-bottom:14px;max-width:38em}` +
  `${box} .${heroNameClass}{font-size:48px;` +
  `line-height:56px;font-weight:400;` +
  `letter-spacing:-0.01em;margin:0 0 14px;` +
  `border:0;padding:0;font-feature-settings:"palt"}` +
  `${box} .${heroTaglineClass}{font-size:28px;` +
  `line-height:42px;font-weight:400;` +
  `font-feature-settings:"palt";` +
  `color:${cvar("text")};margin:0 0 14px}` +
  `${box} .${heroTextClass}{font-size:16px;` +
  `line-height:28px;color:${cvar("muted")};` +
  `margin:0 0 28px}` +
  `.${heroActionsClass}{display:flex;flex-wrap:wrap;` +
  `gap:14px;margin:0 0 28px}` +
  `${btn}{display:inline-flex;align-items:center;` +
  `margin:0;padding:7px 21px;font-size:15px;` +
  `line-height:28px;` +
  `font-weight:400;text-decoration:none;` +
  `border:1px solid ${cvar("border")};` +
  `color:${cvar("text")};background:${cvar("surface")};` +
  `transition:${fade("border-color", "color", "background-color", "opacity")}}` +
  `${btn}:hover{border-color:${cvar("primary-base")};` +
  `color:${cvar("text")};text-decoration:none}` +
  `${box} a.${heroActionPrimaryClass}{` +
  `background:${cvar("primary-base")};` +
  `border-color:${cvar("primary-base")};` +
  `color:${cvar("surface")}}` +
  `${box} a.${heroActionPrimaryClass}:hover{opacity:0.88;` +
  `color:${cvar("surface")}}` +
  `.${heroInstallClass}{margin:0}` +
  `${box} .${heroInstallClass} code{` +
  `display:inline-block;` +
  `padding:7px 14px;font-size:14px;line-height:28px;` +
  `border:1px solid ${cvar("border")};` +
  `background:${cvar("surface-2")}}` +
  // a phone column: the display sizes step down a grid
  `@media (max-width:639px){${box}{padding:28px 0}` +
  `${box} .${heroNameClass}{font-size:33px;line-height:42px}` +
  `${box} .${heroTaglineClass}{font-size:20px;line-height:28px}}`;
