import { type SoftStr } from "plgg";
import {
  type KitPart,
  kitParts,
} from "plggmatic/Meta/model/parts";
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
import { interactionCss } from "plggmatic/Style/usecase/interactionCss";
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
  only: ReadonlyArray<KitPart> = kitParts,
): SoftStr =>
  kitSystemCss(theme, only) +
  kitTypesetCss(theme) +
  kitAppearanceCss(theme, appearance, only);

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
  only: ReadonlyArray<KitPart> = kitParts,
): SoftStr =>
  metricCss(theme) +
  systemCss(theme, only) +
  when(
    only,
    "headingAnchor",
    headingAnchorSystemCss,
  );

/** The appearance half: the palette and the look. */
export const kitAppearanceCss = (
  theme: Theme,
  appearance: Appearance = monochrome,
  only: ReadonlyArray<KitPart> = kitParts,
): SoftStr =>
  schemeCss(theme) +
  when(only, "themeToggle", themeToggleCss) +
  when(only, "languageMenu", languageMenuCss) +
  when(only, "connectorMenu", connectorMenuCss) +
  when(
    only,
    "headingAnchor",
    headingAnchorAppearanceCss(theme),
  ) +
  when(only, "docPager", docPagerCss) +
  when(only, "hero", heroCss) +
  appearanceCss(theme)(appearance, only) +
  docChromeCss(theme) +
  interactionCss(theme);

/** A part's rules when the part is chosen, else nothing. */
const when = (
  only: ReadonlyArray<KitPart>,
  part: KitPart,
  css: SoftStr,
): SoftStr => (only.includes(part) ? css : "");
