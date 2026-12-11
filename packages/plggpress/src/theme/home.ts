import {
  type Option,
  type Result,
  type InvalidError,
  type SoftStr,
  asObj,
  asSoftStr,
  cast,
  forOptionProp,
  forProp,
  mapOption,
  matchOption,
  none,
  pipe,
  toOption,
} from "plgg";
import { foldYaml, type YamlMap } from "plgg-md";
import { type Html } from "plggpress/framework";
import { hero, type HeroAction } from "plggstrap";
import { href } from "plggpress/Href/usecase/href";

/** A call to action as the frontmatter writes it. */
type ActionInput = Readonly<{
  label: SoftStr;
  link: SoftStr;
}>;

/**
 * A home page's opening, as its frontmatter writes it:
 *
 * ```yaml
 * layout: home
 * hero:
 *   name: plgg
 *   tagline: One line saying what it is.
 *   text: A short paragraph.
 *   install: npm install plgg
 * primary: {label: Get started, link: /start/}
 * secondary: {label: GitHub, link: https://github.com/…}
 * ```
 */
type HomeInput = Readonly<{
  hero: Readonly<{
    name: SoftStr;
    tagline: SoftStr;
    text: Option<SoftStr>;
    install: Option<SoftStr>;
  }>;
  primary: Option<ActionInput>;
  secondary: Option<ActionInput>;
}>;

const asAction = (
  v: unknown,
): Result<ActionInput, InvalidError> =>
  cast(
    v,
    asObj,
    forProp("label", asSoftStr),
    forProp("link", asSoftStr),
  );

const asHome = (
  v: unknown,
): Result<HomeInput, InvalidError> =>
  cast(
    v,
    asObj,
    forProp("hero", (h: unknown) =>
      cast(
        h,
        asObj,
        forProp("name", asSoftStr),
        forProp("tagline", asSoftStr),
        forOptionProp("text", asSoftStr),
        forOptionProp("install", asSoftStr),
      ),
    ),
    forOptionProp("primary", asAction),
    forOptionProp("secondary", asAction),
  );

const listOf = <T>(
  o: Option<T>,
): ReadonlyArray<T> =>
  matchOption(
    (): ReadonlyArray<T> => [],
    (v: T): ReadonlyArray<T> => [v],
  )(o);

/** The hero for a home page's frontmatter, with its
 * links resolved against the site's base. */
const build =
  (base: SoftStr) =>
  (home: HomeInput): Html<never> =>
    hero({
      name: home.hero.name,
      tagline: home.hero.tagline,
      text: listOf(home.hero.text),
      install: listOf(home.hero.install),
      actions: [
        ...listOf(home.primary).map(
          (a: ActionInput): HeroAction => ({
            label: a.label,
            href: href(base)(a.link),
            primary: true,
          }),
        ),
        ...listOf(home.secondary).map(
          (a: ActionInput): HeroAction => ({
            label: a.label,
            href: href(base)(a.link),
            primary: false,
          }),
        ),
      ],
    });

/**
 * The hero a `layout: home` page opens with, built from
 * its frontmatter; `None` for any other page, or when the
 * frontmatter does not describe a hero (the page then
 * renders as an ordinary document).
 */
export const homeHero = (
  base: SoftStr,
  layout: Option<SoftStr>,
  data: Option<YamlMap>,
): Option<Html<never>> =>
  layout.__tag === "Some" &&
  layout.content === "home" &&
  data.__tag === "Some"
    ? pipe(
        asHome(foldYaml(data.content)),
        toOption,
        mapOption(build(base)),
      )
    : none();
