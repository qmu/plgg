import { type SoftStr } from "plgg";
import { type Theme } from "plggmatic/Style/model/theme";
import { metricCss } from "plggmatic/Style/usecase/metricCss";
import {
  defaultTypesetting,
  typesetCss,
} from "plggmatic/Style/model/typesetting";
import { schemeCss } from "plggmatic/Style/usecase/schemeCss";
import { themeToggleCss } from "plggmatic/Component/usecase/themeToggle";
import { languageMenuCss } from "plggmatic/Component/usecase/languageMenu";
import { connectorMenuCss } from "plggmatic/Component/usecase/connectorMenu";
import {
  headingAnchorSystemCss,
  headingAnchorAppearanceCss,
} from "plggmatic/Component/usecase/headingAnchor";
import { docPagerCss } from "plggmatic/Component/usecase/docPager";
import { heroCss } from "plggmatic/Component/usecase/hero";
import { docChromeCss } from "plggmatic/Shell/usecase/docChrome";
import { systemCss } from "plggmatic/System/usecase/systemCss";
import {
  type Appearance,
  monochrome,
} from "plggmatic/Appearance/model/appearance";
import { appearanceCss } from "plggmatic/Appearance/usecase/appearanceCss";

/**
 * EVERYTHING a plggmatic screen needs, as two halves in
 * the one order that works:
 *
 * 1. **the system** — the metrics and `systemCss`: where
 *    things are and how they behave;
 * 2. **an appearance** — the palette's scheme and
 *    `appearanceCss`: how they look. {@link monochrome}
 *    unless the product says otherwise.
 *
 * ```ts
 * style.textContent = kitCss(defaultTheme);          // the default look
 * style.textContent = kitCss(myTheme, myAppearance); // the product's own
 * ```
 *
 * The halves are separable on purpose — {@link kitSystemCss}
 * and {@link kitAppearanceCss} — so a product can change
 * its appearance at run time by replacing the second and
 * leaving the first alone: nothing moves, everything is
 * redressed. Escape-safe.
 */
export const kitCss = (
  theme: Theme,
  appearance: Appearance = monochrome,
): SoftStr =>
  kitSystemCss(theme) +
  kitTypesetCss(theme) +
  kitAppearanceCss(theme, appearance);

/**
 * The typesetting half: where a document's text sits —
 * its grid, measure, sizes and gaps. Neither layout nor
 * look: text is a spatial element with rules of its own,
 * decided once and shared by every appearance.
 */
export const kitTypesetCss = (
  theme: Theme,
): SoftStr =>
  typesetCss(
    `.${theme.prefix}-doc`,
    defaultTypesetting,
  );

/** The system half: metrics, structure, behaviour. */
export const kitSystemCss = (
  theme: Theme,
): SoftStr =>
  metricCss(theme) +
  systemCss(theme) +
  headingAnchorSystemCss;

/** The appearance half: the palette and the look. */
export const kitAppearanceCss = (
  theme: Theme,
  appearance: Appearance = monochrome,
): SoftStr =>
  schemeCss(theme) +
  themeToggleCss +
  languageMenuCss +
  connectorMenuCss +
  headingAnchorAppearanceCss(theme) +
  docPagerCss +
  heroCss +
  appearanceCss(theme)(appearance) +
  docChromeCss(theme);
