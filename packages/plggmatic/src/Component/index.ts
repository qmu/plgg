/**
 * The plggmatic Component module: the seed set of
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
} from "plggmatic/Component/model/interaction";
export {
  type ButtonProps,
  button,
} from "plggmatic/Component/usecase/button";
export {
  type TextLinkProps,
  textLink,
} from "plggmatic/Component/usecase/textLink";
export {
  type HeadingLevel,
  heading,
  prose,
} from "plggmatic/Component/usecase/typography";
export {
  type ThemeToggleProps,
  themeToggle,
  staticThemeToggle,
  themeToggleClass,
  themeToggleCss,
} from "plggmatic/Component/usecase/themeToggle";
export {
  type LanguageOption,
  type LanguageMenuProps,
  languageMenu,
  languageMenuClass,
  languageToggleClass,
  languageListClass,
  languageOptionClass,
  languageMenuCss,
} from "plggmatic/Component/usecase/languageMenu";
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
} from "plggmatic/Component/usecase/connectorMenu";
export {
  headingAnchor,
  headingAnchorClass,
  headingAnchorSystemCss,
  headingAnchorAppearanceCss,
} from "plggmatic/Component/usecase/headingAnchor";
export {
  docPager,
  type DocPagerLink,
  type DocPagerProps,
  docPagerClass,
  docPagerLinkClass,
  docPagerDirClass,
  docPagerTitleClass,
  docPagerCss,
} from "plggmatic/Component/usecase/docPager";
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
} from "plggmatic/Component/usecase/hero";
export { type NavItem } from "plggmatic/Component/model/navItem";
export { navTree } from "plggmatic/Component/usecase/navTree";
export {
  type NavGroup,
  type SidebarNavProps,
  sidebarNav,
  sidebarNavClass,
  sidebarNavCss,
  sidebarNavRevealScript,
} from "plggmatic/Component/usecase/sidebarNav";
export {
  type ColHeadProps,
  colHead,
} from "plggmatic/Component/usecase/colHead";
export {
  type Crumb,
  breadcrumb,
} from "plggmatic/Component/usecase/breadcrumb";
// Form controls + action overlays (ticket 12). The
// barrel's earlier promise ("form controls, tables, and
// overlays arrive in later tickets") is now delivered for
// controls, the confirm dialog, and toasts; tables remain.
export {
  type TextInputProps,
  textInput,
} from "plggmatic/Component/usecase/textInput";
export {
  type TextAreaProps,
  textArea,
} from "plggmatic/Component/usecase/textArea";
export {
  type SelectOption,
  type SelectProps,
  selectInput,
} from "plggmatic/Component/usecase/selectInput";
export {
  type CheckboxProps,
  checkbox,
} from "plggmatic/Component/usecase/checkbox";
export {
  type Control,
  type FormField,
  type FieldState,
  type DeclaredFormProps,
  fieldControl,
  declaredForm,
} from "plggmatic/Component/usecase/declaredForm";
export {
  type ConfirmDialogProps,
  confirmDialog,
} from "plggmatic/Component/usecase/confirmDialog";
export {
  type Tone,
  type ToastProps,
  tones,
  toast,
  toaster,
} from "plggmatic/Component/usecase/toast";
export {
  type ChoiceProps,
  type EntryProps,
  type ToggleProps,
  propertyList,
  propertyRow,
  choice,
  entry,
  toggle,
} from "plggmatic/Component/usecase/properties";
