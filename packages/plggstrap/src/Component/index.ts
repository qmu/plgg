/**
 * The plggstrap Component module: the seed set of
 * fundamental components, each a pure `(props) =>
 * Html<Msg>` styled through the token utilities, each
 * carrying exactly one recorded interaction rule (see
 * each function's doc comment). An explicit named barrel
 * (house style); the set is deliberately small — form
 * controls, tables, and overlays arrive in later
 * tickets, each with its own rule. The shared
 * interaction-state vocabulary is defined once in
 * `model/interaction` and imported by all.
 */
export {
  type InteractionState,
  focusRing,
  hoverDim,
  pressDim,
} from "plggstrap/Component/model/interaction";
export {
  type ButtonProps,
  button,
} from "plggstrap/Component/usecase/button";
export {
  type TextLinkProps,
  textLink,
} from "plggstrap/Component/usecase/textLink";
export {
  type HeadingLevel,
  heading,
  prose,
} from "plggstrap/Component/usecase/typography";
export {
  type ThemeToggleProps,
  themeToggle,
  staticThemeToggle,
  themeToggleClass,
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
export { type NavItem } from "plggstrap/Component/model/navItem";
export { navTree } from "plggstrap/Component/usecase/navTree";
export {
  type NavGroup,
  type SidebarNavProps,
  sidebarNav,
  sidebarNavClass,
  sidebarNavCss,
  sidebarNavRevealScript,
} from "plggstrap/Component/usecase/sidebarNav";
export {
  type ColHeadProps,
  colHead,
} from "plggstrap/Component/usecase/colHead";
export {
  type Crumb,
  breadcrumb,
} from "plggstrap/Component/usecase/breadcrumb";
// Form controls + action overlays (ticket 12). The
// barrel's earlier promise ("form controls, tables, and
// overlays arrive in later tickets") is now delivered for
// controls, the confirm dialog, and toasts; tables remain.
export {
  type TextInputProps,
  textInput,
} from "plggstrap/Component/usecase/textInput";
export {
  type TextAreaProps,
  textArea,
} from "plggstrap/Component/usecase/textArea";
export {
  type SelectOption,
  type SelectProps,
  selectInput,
} from "plggstrap/Component/usecase/selectInput";
export {
  type CheckboxProps,
  checkbox,
} from "plggstrap/Component/usecase/checkbox";
export {
  type ConfirmDialogProps,
  confirmDialog,
} from "plggstrap/Component/usecase/confirmDialog";
export {
  type Tone,
  type ToastProps,
  tones,
  toast,
  toaster,
} from "plggstrap/Component/usecase/toast";
export {
  type ChoiceProps,
  type EntryProps,
  type ToggleProps,
  propertyList,
  propertyRow,
  choice,
  entry,
  toggle,
} from "plggstrap/Component/usecase/properties";
