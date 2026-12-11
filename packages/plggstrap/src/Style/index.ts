/**
 * The plggstrap Style module: the framework's typed
 * color-scheme seed. An explicit named barrel (house
 * style) — it grows one recorded token/utility at a time
 * as components demand them, never as a pre-built
 * catalog. Surfaced to consumers through the
 * `plggstrap/style` subpath (see `src/styleEntry.ts`),
 * where these color atoms shadow plgg-view's literal-hex
 * ones.
 */
export {
  type Color,
  // `SemanticRole`/`Neutral` are re-exported; the token
  // `Variant` union is intentionally NOT — plgg-view's
  // style surface already exports a `Variant` (the
  // {selector, styles} CSS variant) and `styleEntry`
  // re-exports it, so the token variant stays importable
  // from `plggstrap/Style/model/token` to avoid shadowing.
  type SemanticRole,
  type Neutral,
  colors,
  // The token-vocabulary arrays (values, not the `Variant`
  // type above): a consumer building a token reference — the
  // demo-2 swatch grid — groups by these.
  neutrals,
  semanticRoles,
  variants,
  colorVar,
} from "plggstrap/Style/model/token";
// The parameterized design language: the closed `Theme`
// contract + the neutral `defaultTheme` (today's monochrome
// `--pm-*`). Emitters take a `Theme`; the atoms and the
// `themeToggle*` chrome bind `colorVar`/`metricVar` to
// `defaultTheme`.
export {
  type Theme,
  defaultTheme,
} from "plggstrap/Style/model/theme";
export {
  type Scheme,
  schemes,
} from "plggstrap/Style/model/scheme";
export {
  type TypeRole,
  type FontWeight,
  type TypeScale,
  type CompactType,
  typeRoles,
  fontWeights,
  regular,
  medium,
  semibold,
  typeScale,
  sansFontStack,
} from "plggstrap/Style/model/typography";
export {
  type Breakpoint,
  breakpoints,
  breakpointPx,
  minWidth,
  maxWidth,
} from "plggstrap/Style/model/breakpoint";
export {
  type Metric,
  metrics,
  metricValue,
  metricVar,
} from "plggstrap/Style/model/metric";
export {
  type ZBand,
  zBands,
  zValue,
} from "plggstrap/Style/model/zIndex";
export {
  type HexColor,
  asHexColor,
} from "plggstrap/Style/model/hexColor";
export {
  type Palette,
  defaultPalette,
  asPalette,
  paletteHex,
  colorHex,
  hex,
} from "plggstrap/Style/model/palette";
export {
  appearanceStorageKey,
  decideScheme,
} from "plggstrap/Style/model/appearance";
export {
  type SchemeRoot,
  type SchemeStorage,
  appearanceInitScript,
  injectAppearanceScript,
  applyScheme,
} from "plggstrap/Style/usecase/appearanceScript";
export { contrastRatio } from "plggstrap/Style/usecase/contrast";
export {
  bg,
  color,
  textColor,
  border,
  borderColor,
  outline,
  basis,
  fluid,
  lineHeight,
  weight,
  zIndex,
  typeStyle,
  measure,
} from "plggstrap/Style/usecase/utilities";
export {
  schemeCss,
  schemeCssOf,
} from "plggstrap/Style/usecase/schemeCss";
export { chromeCss } from "plggstrap/Style/usecase/chromeCss";
export {
  type RunwayOptions,
  runwayCss,
} from "plggstrap/Style/usecase/runwayCss";
export {
  type ComponentSlot,
  componentSlots,
  slotSelector,
} from "plggstrap/Style/model/componentSlot";
export {
  type SlotStyle,
  slotStyle,
  asSlotStyle,
  slotStyleCss,
  slotCss,
} from "plggstrap/Style/usecase/slotCss";
export { metricCss } from "plggstrap/Style/usecase/metricCss";
export { reducedMotionCss } from "plggstrap/Style/usecase/reducedMotion";
export {
  type SyntaxKind,
  syntaxKinds,
  syntaxPalette,
  syntaxHex,
  syntaxVar,
} from "plggstrap/Style/model/syntax";
export { syntaxCss } from "plggstrap/Style/usecase/syntaxCss";
export {
  type WorkspaceOptions,
  workspaceOptions,
  workspaceCss,
} from "plggstrap/Style/usecase/workspaceCss";
export {
  type ShareStep,
  type ShareOptions,
  shareOptions,
  shareCss,
} from "plggstrap/Style/usecase/shareCss";
export { carouselCss } from "plggstrap/Style/usecase/carouselCss";
