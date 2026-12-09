import { type SoftStr } from "plgg";
import { type Theme } from "plggmatic/Style/model/theme";
import { maxWidth } from "plggmatic/Style/model/breakpoint";
import { colorVar } from "plggmatic/Style/model/token";
import { type Appearance } from "plggmatic/Appearance/model/appearance";

/**
 * The brand keeps its ellipsis in the head. Only the
 * optional pair of labels switches when the sidebar
 * becomes a drawer; a single text label is unchanged.
 */
export const shellBrandSystemCss = (
  theme: Theme,
): SoftStr => `
.${theme.prefix}-shell-brand{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${theme.prefix}-shell-brand-full{display:inline}
.${theme.prefix}-shell-brand-home{display:none}
@media ${maxWidth("lg")}{
.${theme.prefix}-shell-brand-full{display:none}
.${theme.prefix}-shell-brand-home{display:inline}
}
`;

/**
 * Both labels inherit the same brand typography and
 * current-page ink from their link. Appearance changes
 * never decide which label is visible.
 */
export const shellBrandAppearanceCss =
  (theme: Theme) =>
  (appearance: Appearance): SoftStr => `
.${theme.prefix}-shell-brand{margin-left:-.5rem;padding:.25rem .5rem;border-radius:${appearance.radius};font-size:1rem;letter-spacing:-.01em;line-height:1.25rem;font-weight:400;color:${colorVar(theme)("text")};text-decoration:none;transition:background-color ${appearance.quick} ${appearance.fade},color ${appearance.quick} ${appearance.fade}}
.${theme.prefix}-shell-brand:focus-visible{outline:${appearance.ruleWidth} solid ${colorVar(theme)(appearance.rule)};outline-offset:-1px}
.${theme.prefix}-shell-brand[aria-current]{background:${colorVar(theme)(appearance.current.fill)};color:${colorVar(theme)(appearance.current.ink)}}
`;
