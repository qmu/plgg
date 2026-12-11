import { type SoftStr } from "plgg";
import {
  type KitPart,
  kitParts,
} from "plggstrap/Meta/model/parts";
import { type Theme } from "plggstrap/Style/model/theme";
import { metricCss } from "plggstrap/Style/usecase/metricCss";
import {
  defaultTypesetting,
  typesetCss,
} from "plggstrap/Style/model/typesetting";
import { schemeCss } from "plggstrap/Style/usecase/schemeCss";
import { themeToggleCss } from "plggstrap/Component/usecase/themeToggle";
import { languageMenuCss } from "plggstrap/Component/usecase/languageMenu";
import { connectorMenuCss } from "plggstrap/Component/usecase/connectorMenu";
import {
  headingAnchorSystemCss,
  headingAnchorAppearanceCss,
} from "plggstrap/Component/usecase/headingAnchor";
import { docPagerCss } from "plggstrap/Component/usecase/docPager";
import { heroCss } from "plggstrap/Component/usecase/hero";
import { docChromeCss } from "plggstrap/Shell/usecase/docChrome";
import { interactionCss } from "plggstrap/Style/usecase/interactionCss";
import { systemCss } from "plggstrap/System/usecase/systemCss";
import {
  type Appearance,
  monochrome,
} from "plggstrap/Appearance/model/appearance";
import { appearanceCss } from "plggstrap/Appearance/usecase/appearanceCss";

/**
 * EVERYTHING a plggstrap screen needs, as two halves in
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
