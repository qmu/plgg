/**
 * The `plggstrap/style` subpath: the engine's THEME
 * surface. It starts as plgg-view's inline-style utilities
 * and token maps, and the engine's own tokens (color
 * scheme, spacing, pane geometry) extend it in place —
 * consumers import the whole vocabulary from this one
 * entry. Kept off the root barrel because utility names
 * (`p`, `text`, …) collide with Html element builders.
 *
 * The engine's themed color atoms (`bg`, `color`,
 * `textColor`, `border`, `borderColor`, `outline`) and
 * its `Color`/`Scheme` types are re-exported AFTER the
 * plgg-view star, so they SHADOW plgg-view's same-named
 * literal-hex utilities: importing `bg` from
 * `plggstrap/style` yields the `var(--pm-*)`, scheme-aware
 * version. Everything else (layout, spacing, sizing,
 * radius, font-size, `style_`) is plgg-view's, unchanged.
 *
 * The `themeToggle*` family is routed here too (its source
 * stays in `Component/`): the appearance toggle is theme
 * machinery, so routing it through `/style` makes this
 * subpath boundary equal the runtime/theme surface
 * boundary a consumer imports across.
 */
export * from "plgg-view/style";
// Routed from the SPECIFIC themeToggle module, not the
// `Component` barrel: pulling the whole barrel would drag
// every component (each imports atoms from this `/style`
// barrel) into styleEntry's own evaluation graph and
// close import cycles. themeToggle's source stays in
// `Component/`.
export {
  type ThemeToggleProps,
  themeToggle,
  staticThemeToggle,
  themeToggleClass,
  sunClass,
  moonClass,
  themeToggleCss,
} from "plggstrap/Component/usecase/themeToggle";
export {
  type LanguageOption,
  type LanguageMenuProps,
  languageMenu,
  languageMenuClass,
  languageToggleClass,
  languageListClass,
  languageOptionClass,
  languageMenuCss,
} from "plggstrap/Component/usecase/languageMenu";
export {
  type ConnectorField,
  type ConnectorMenuProps,
  connectorMenu,
  connectorMenuClass,
  connectorToggleClass,
  connectorPanelClass,
  connectorFieldClass,
  connectorCopyClass,
  connectorMenuCss,
} from "plggstrap/Component/usecase/connectorMenu";
export {
  headingAnchor,
  headingAnchorClass,
  headingAnchorSystemCss,
  headingAnchorAppearanceCss,
} from "plggstrap/Component/usecase/headingAnchor";
export {
  docPager,
  type DocPagerLink,
  type DocPagerProps,
  docPagerClass,
  docPagerLinkClass,
  docPagerDirClass,
  docPagerTitleClass,
  docPagerCss,
} from "plggstrap/Component/usecase/docPager";
export {
  type HeroAction,
  type HeroProps,
  hero,
  heroClass,
  heroNameClass,
  heroTaglineClass,
  heroTextClass,
  heroActionsClass,
  heroActionClass,
  heroActionPrimaryClass,
  heroInstallClass,
  heroCss,
} from "plggstrap/Component/usecase/hero";
export {
  type NavGroup,
  type SidebarNavProps,
  sidebarNav,
  sidebarNavClass,
  sidebarNavCss,
  sidebarNavRevealScript,
} from "plggstrap/Component/usecase/sidebarNav";
export { type NavItem } from "plggstrap/Component/model/navItem";
export {
  colClass,
  foldClass,
  trailClass,
  leavingAttr,
  replacingAttr,
  openedAttr,
  selector,
} from "plggstrap/Meta/model/classHooks";
export {
  type Theme,
  defaultTheme,
  type Color,
  type SemanticRole,
  type Neutral,
  type Scheme,
  type HexColor,
  type Palette,
  type SchemeRoot,
  type SchemeStorage,
  type TypeRole,
  type FontWeight,
  type TypeScale,
  type CompactType,
  type Breakpoint,
  type Metric,
  type ZBand,
  colors,
  neutrals,
  semanticRoles,
  variants,
  schemes,
  colorHex,
  colorVar,
  asHexColor,
  defaultPalette,
  asPalette,
  paletteHex,
  hex,
  contrastRatio,
  appearanceStorageKey,
  decideScheme,
  appearanceInitScript,
  injectAppearanceScript,
  applyScheme,
  typeRoles,
  fontWeights,
  regular,
  medium,
  semibold,
  typeScale,
  sansFontStack,
  breakpoints,
  breakpointPx,
  minWidth,
  maxWidth,
  metrics,
  metricValue,
  metricVar,
  zBands,
  zValue,
  bg,
  color,
  textColor,
  border,
  borderColor,
  outline,
  basis,
  fluid,
  // `weight` SHADOWS plgg-view's untyped `weight` (star
  // above) with the closed FontWeight-typed atom.
  weight,
  lineHeight,
  zIndex,
  typeStyle,
  measure,
  type SyntaxKind,
  syntaxKinds,
  syntaxPalette,
  syntaxHex,
  syntaxVar,
  schemeCss,
  schemeCssOf,
  chromeCss,
  type RunwayOptions,
  runwayCss,
  type ComponentSlot,
  componentSlots,
  slotSelector,
  type SlotStyle,
  slotStyle,
  asSlotStyle,
  slotStyleCss,
  slotCss,
  metricCss,
  reducedMotionCss,
  syntaxCss,
} from "plggstrap/Style";
// The plggstrap brand theme builds on
// the engine's theme surface: the branded default `Theme`
// and the palette-override API (ticket A3, the empty-shell
// answer).
export {
  plggstrapTheme,
  plggstrapThemeWithPalette,
  pragmaticTheme,
  pragmaticThemeWithPalette,
} from "plggstrap/brand";
export {
  type WorkspaceOptions,
  workspaceOptions,
  workspaceCss,
} from "plggstrap/Style/usecase/workspaceCss";
export {
  workspaceClass,
  pinnedClass,
  browserClass,
  menuClass,
  seamClass,
  menuOpenAttr,
  menuCompactAttr,
  phoneAttr,
  programmaticScrollAttr,
  widthAttr,
  navClass,
  navNumberedClass,
  navGroupClass,
  navGroupTitleClass,
  navLinkClass,
  navFlatClass,
  navSubgroupClass,
  navSubgroupTitleClass,
  navSubgroupHeadClass,
} from "plggstrap/Meta/model/classHooks";
export {
  type ShareStep,
  type ShareOptions,
  shareOptions,
  shareCss,
} from "plggstrap/Style/usecase/shareCss";
export {
  shareClass,
  spanTwoClass,
  shareInsetVar,
  shareCardsClass,
} from "plggstrap/Meta/model/classHooks";
export { carouselCss } from "plggstrap/Style/usecase/carouselCss";
export {
  carouselPrevClass,
  carouselNextClass,
} from "plggstrap/Meta/model/classHooks";
export { carouselInitScript } from "plggstrap/Navigate/usecase/carouselScript";
export { codeCopyInitScript } from "plggstrap/Navigate/usecase/codeCopyScript";
export { connectorCopyInitScript } from "plggstrap/Navigate/usecase/connectorCopyScript";

export {
  docChromeCss,
  docChromeInitScript,
  defaultDocChromeOptions,
  type DocChromeOptions,
  docChromeClass,
} from "plggstrap/Shell/usecase/docChrome";
export {
  type Motion,
  motionVar,
  fadeOf,
  fadeTransition,
  quickTransition,
} from "plggstrap/Style/model/motion";
