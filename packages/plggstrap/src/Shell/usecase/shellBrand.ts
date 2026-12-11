import {
  type SoftStr,
  type Option,
  matchOption,
} from "plgg";
import {
  type Html,
  type Flow,
  a,
  span,
  text,
  href,
  attr,
  class_,
} from "plgg-view";
import {
  shellBrandClass,
  shellBrandFullClass,
  shellBrandHomeClass,
} from "plggstrap/Meta/model/classHooks";

/**
 * The sidebar's way home. A short label is opt-in: None
 * keeps the full label as plain text at every width.
 */
export type ShellBrandProps = Readonly<{
  fullLabel: SoftStr;
  homeLabel: Option<SoftStr>;
  home: SoftStr;
  atHome: boolean;
}>;

/**
 * The product name on a permanent sidebar, optionally
 * replaced by a localized home label inside its drawer.
 * Both labels are real text; the system sheet switches
 * their display at the shell's lg boundary, so only the
 * visible label names the link for assistive technology.
 * Extra classes let existing consumers retain their hooks.
 */
export const shellBrand = <Msg>(
  props: ShellBrandProps,
  classes: ReadonlyArray<SoftStr> = [],
): Html<Msg, "a"> =>
  a(
    [
      href(props.home),
      ...(props.atHome
        ? [attr("aria-current", "page")]
        : []),
      class_(
        [...classes, shellBrandClass].join(" "),
      ),
    ],
    matchOption<
      SoftStr,
      ReadonlyArray<Flow<Msg>>
    >(
      () => [text(props.fullLabel)],
      (homeLabel) => [
        span(
          [class_(shellBrandFullClass)],
          [text(props.fullLabel)],
        ),
        span(
          [class_(shellBrandHomeClass)],
          [text(homeLabel)],
        ),
      ],
    )(props.homeLabel),
  );
