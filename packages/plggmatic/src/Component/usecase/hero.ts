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
import {
  colorVar,
  defaultTheme,
} from "plggmatic/Style";

const cvar = colorVar(defaultTheme);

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
  `${box}{padding:3.5rem 0 2.5rem;` +
  `border-bottom:1px solid ${cvar("border")};` +
  `margin-bottom:2.5rem}` +
  `${box} .${heroNameClass}{font-size:3.25rem;` +
  `line-height:1.1;font-weight:700;` +
  `letter-spacing:-0.02em;margin:0 0 1rem;` +
  `border:0;padding:0}` +
  `${box} .${heroTaglineClass}{font-size:1.6rem;` +
  `line-height:1.4;font-weight:600;` +
  `color:${cvar("text")};margin:0 0 1rem;` +
  `max-width:36rem}` +
  `${box} .${heroTextClass}{font-size:1.05rem;` +
  `line-height:1.8;color:${cvar("muted")};` +
  `margin:0 0 1.75rem;max-width:40rem}` +
  `.${heroActionsClass}{display:flex;flex-wrap:wrap;` +
  `gap:0.75rem;margin:0 0 1.75rem}` +
  `${btn}{display:inline-flex;align-items:center;` +
  `padding:0.65rem 1.4rem;font-size:0.95rem;` +
  `font-weight:600;text-decoration:none;` +
  `border:1px solid ${cvar("border")};` +
  `color:${cvar("text")};background:${cvar("surface")}}` +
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
  `padding:0.6rem 1rem;font-size:0.9rem;` +
  `border:1px solid ${cvar("border")};` +
  `background:${cvar("surface-2")}}` +
  // a phone column: the display sizes step down
  `@media (max-width:639px){${box}{padding:2rem 0 1.5rem}` +
  `${box} .${heroNameClass}{font-size:2.25rem}` +
  `${box} .${heroTaglineClass}{font-size:1.25rem}}`;
