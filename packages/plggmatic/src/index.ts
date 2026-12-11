/**
 * plggmatic — the Pragmatic design system on the plgg
 * family, and the home of its UI engine (absorbed back
 * from the retired `plgg-ui` package; the engine depends
 * only on `plgg` and `plgg-view`). The root barrel is
 * the RUNTIME surface: an explicit named-export list of
 * layout combinators, components, forms, the declarative
 * vocabulary, the scheduler, and the renderers. The THEME
 * surface (token utilities, scheme-aware color atoms, CSS
 * emitters, and the `themeToggle*` family) lives on the
 * `plggmatic/style` subpath (see `src/styleEntry.ts`) so
 * their Tailwind-style names (`p`, `text`, …) never
 * collide with the Html element builders here, and so the
 * subpath boundary equals the runtime/theme surface
 * boundary a consumer imports across.
 *
 * The `themeToggle*` family — routed onto the `/style`
 * subpath — is ALSO re-exported HERE on the root, because
 * plggmatic's historical root surface (where consumers
 * still import `themeToggle*`) carries it.
 */
export {
  frameworkName,
  cssPrefix,
} from "plggmatic/Meta/model/identity";
// Every class hook the framework emits, plus the helpers
// for naming its custom properties and selectors. A hook
// that is not exported is not a contract: the framework
// renders these into a consumer's DOM, so a consumer that
// styles one imports it here rather than typing a `pm-`
// literal that no compiler checks
// (scripts/gate-framework-names.sh).
export {
  btnClass,
  btnPrimaryClass,
  btnOutlineClass,
  btnLinkClass,
  btnCornerClass,
  btnDangerClass,
  actionsClass,
  actionsEndClass,
  disabledClass,
  modalClass,
  backdropClass,
  dialogClass,
  dialogTitleClass,
  dialogActionsClass,
  toasterClass,
  toastClass,
  toastCloseClass,
  toastToneClass,
  formClass,
  graphClass,
  graphSvgClass,
  graphDragClass,
  graphNodeClass,
  graphCurrentClass,
  graphSelectedClass,
  graphEdgeClass,
  graphEdgeSoftClass,
  graphLabelClass,
  graphBodyClass,
  graphIdClass,
  graphMeasureClass,
  embedClass,
  embedNoteClass,
  embedFrameClass,
  embedBareClass,
  embedFullClass,
  embedOpenClass,
  embedCloseClass,
  stripViewportClass,
  stripClass,
  stripRevealClass,
  stripColumnClass,
  stripWideClass,
  stripFlushClass,
  stripFillClass,
  stripFadeClass,
  stripBarClass,
  stripBarTitleClass,
  titleButtonClass,
  stageClass,
  stageBusyClass,
  stageIdleClass,
  stageMeasureClass,
  stageTitleClass,
  stageRecentClass,
  statuslineClass,
  statuslineMeterClass,
  wideOnlyClass,
  narrowOnlyClass,
  dropClass,
  dropItemClass,
  floatEndClass,
  fillClass,
  fieldGridsClass,
  fieldGridClass,
  fieldGrid3Class,
  fieldGridCaptionClass,
  halvesHostClass,
  halvesClass,
  tableFactsClass,
  scrollXClass,
  scrollYClass,
  preWrapClass,
  nowrapClass,
  inlineClass,
  blockClass,
  endClass,
  wrapFullClass,
  alignEndClass,
  alignBaseClass,
  alignCenterClass,
  selfStartClass,
  rawClass,
  transcriptClass,
  exchangeClass,
  saidClass,
  saidLabelClass,
  saidQuotedClass,
  replyClass,
  replyPartClass,
  replyLabelClass,
  replyHeadClass,
  replyWhoClass,
  replyOpsClass,
  replyFootClass,
  replyUsageClass,
  proseClass,
  composerClass,
  composerDockClass,
  composerInputClass,
  composerBarClass,
  composerToolClass,
  composerGapClass,
  composerNoteClass,
  composerSendClass,
  composerStopClass,
  composerRoomyClass,
  paletteClass,
  paletteOverClass,
  paletteOptionClass,
  paletteNameClass,
  paletteDescClass,
  actionListClass,
  actionClass,
  actionTitleClass,
  actionMetaClass,
  actionNoteClass,
  actionCellsClass,
  actionCellClass,
  actionCodeClass,
  actionStatusClass,
  actionFailedClass,
  fieldsetClass,
  propsWrapClass,
  codeLineClass,
  codeAddClass,
  codeDelClass,
  codeHunkClass,
  fieldsClass,
  fieldClass,
  fieldLabelClass,
  fieldErrorClass,
  fieldRequiredClass,
  fieldValueClass,
  inputClass,
  checkClass,
  checkboxClass,
  checkLabelClass,
  fieldNumClass,
  fieldFlagClass,
  fieldMomentClass,
  fieldRefClass,
  fieldMediaClass,
  colHeadClass,
  colHeadTitleClass,
  colHeadLinkClass,
  crumbsClass,
  crumbHereClass,
  crumbLinkClass,
  crumbSepClass,
  schedulerClass,
  singleClass,
  backClass,
  hintClass,
  errorClass,
  menuBodyClass,
  listClass,
  listItemClass,
  listActionsClass,
  listActionClass,
  rowLinkClass,
  boardClass,
  tileClass,
  tileBodyClass,
  tileLinkClass,
  tileLabelClass,
  tileCaptionClass,
  queryClass,
  queryChoiceClass,
  cssVar,
  cssVarRef,
  selector,
  foldClass,
  trailClass,
  leavingAttr,
  replacingAttr,
  openedAttr,
} from "plggmatic/Meta/model/classHooks";
export {
  type PaneRole,
  type Parts,
  landmarkTag,
  rowClass,
  colClass,
  paneClass,
  row,
  rowWith,
  column,
  columnWith,
  pane,
  navPane,
  mainPane,
  asidePane,
} from "plggmatic/Layout";
// --- Navigate: the strip's screen state, and the URL ---
// that carries it. Framework-owned because the framework
// emits the strip.
export {
  type Column,
  type Composition,
  columnOf,
  columnWithSpan,
  soloComposition,
  columnsOf,
  restParam,
  spanParam,
  entrySeparator,
  fieldSeparator,
  escapeChar,
  decodeComposition,
  compositionQuery,
  compositionHref,
  stripAttr,
  columnAttr,
  spanAttr,
  navHookName,
  partnersMeta,
  embeddersMeta,
  embedParam,
  embeddedAttr,
  frameClass,
  strip,
  documentColumn,
  navigationInitScript,
  injectNavigationScript,
  type Trail,
  type TrailResolver,
  type TrailColumn,
  resolveTrail,
  settledTrail,
  foldTrail,
  stepFrom,
  restep,
  type StepCodec,
  trailParam,
  stepSeparator,
  encodeTrail,
  decodeTrail,
  trailQuery,
  printSteps,
  parseSteps,
} from "plggmatic/Navigate";
// The `themeToggle*` family (component + class/CSS/static
// helpers) is part of the THEME surface, so it is routed
// through `plggmatic/style` (see `src/styleEntry.ts`); its
// source stays physically in `Component/`, only the export
// is routed. Everything else here is the runtime surface.
export {
  type InteractionState,
  type ButtonProps,
  type TextLinkProps,
  type HeadingLevel,
  type NavItem,
  focusRing,
  hoverDim,
  pressDim,
  button,
  textLink,
  heading,
  prose,
  navTree,
  type ColHeadProps,
  type Crumb,
  colHead,
  breadcrumb,
  type TextInputProps,
  type TextAreaProps,
  type SelectOption,
  type SelectProps,
  type CheckboxProps,
  type ConfirmDialogProps,
  type Tone,
  type ToastProps,
  textInput,
  textArea,
  selectInput,
  checkbox,
  confirmDialog,
  tones,
  toast,
  toaster,
} from "plggmatic/Component";

// --- Form: caster-parsed forms + submission (ticket 12) -
export {
  type ControlKind,
  type SubmissionState,
  type FieldSpec,
  type FormErrors,
  type Payload,
  type FormViewProps,
  type TextControlOptions,
  controlKinds,
  idleSubmission,
  pendingSubmission,
  isPending,
  parseForm,
  errorFor,
  formView,
  formActions,
  fieldLabel,
  errorId,
  errorAria,
  fieldError,
  type Control,
  type FormField,
  type FieldState,
  type DeclaredFormProps,
  fieldControl,
  declaredForm,
} from "plggmatic/Form";

// --- Render: screen-mode renderers (ticket 10/11) -----
export {
  type Mode,
  type Screen,
  modes,
  toggleMode,
  currentScreen,
  type HeaderLink,
  type ExtraColumn,
  type MultiColumnOptions,
  multiColumn,
  multiColumnWith,
  crumbsOf,
  singleColumn,
  renderMode,
  advanceColumns,
} from "plggmatic/Render";

// --- Declarative vocabulary (ticket 09) ---------------
// The framework half: a mode-agnostic declaration (D10)
// from which `schedule` derives a TEA program. Renderers
// (tickets 10/11) consume the derived `Scene`; no type
// here names a column, pane, drawer, or screen.
export {
  type Field,
  type FieldValue,
  type Row,
  field,
  fieldOf,
  textValue,
  numValue,
  flagValue,
  momentValue,
  refValue,
  mediaValue,
  textValue$,
  numValue$,
  flagValue$,
  momentValue$,
  refValue$,
  mediaValue$,
  fieldText,
  refTarget,
  // aliased: `row` is the Layout pane combinator above;
  // the Row data constructor takes the `make` prefix.
  row as makeRow,
} from "plggmatic/Declare/model/Row";
export {
  type Path,
  type TypedSource,
  type Source,
  sync,
  async,
  dynamic,
  adapter,
} from "plggmatic/Declare/model/Source";
// The host capability seam (point 7): one adapter with
// read/apply verbs, the host-supplied actor, a checked
// effect, and the named/default registry the reconciliation
// checks. `toRow` left this surface for keyword projection.
export {
  type Actor,
  type Scope,
  type Effect,
  type ApplyOk,
  type HostAdapter,
  type NamedAdapter,
  type Registry,
  actor,
  scope,
  effect,
  hostAdapter,
  named,
  resolveAdapter,
} from "plggmatic/Declare/model/Adapter";
// Startup reconciliation of adapter bindings + the keyword
// projection (the data alternative to `toRow`) + the apply
// hand-off (adapter.apply → an action-result message).
export {
  type Diagnostic,
  reconcile,
  diagnosticSeverity,
  unknownAdapter$,
  noDefaultAdapter$,
  unusedAdapter$,
} from "plggmatic/Declare/usecase/reconcile";
export {
  type HostRecord,
  type Projected,
  type FieldProjection,
  type Projection,
  asText,
  asNum,
  asMoment,
  asFlag,
  projectField,
  projection,
  projectRow,
} from "plggmatic/Declare/usecase/project";
export { applyVia } from "plggmatic/Schedule/usecase/apply";
export {
  type Query,
  type QueryChoice,
  query,
  queryChoice,
  matchesQuery,
  matchesChoice,
} from "plggmatic/Declare/model/Query";
export {
  type Verb,
  type Confirm,
  type Action,
  type Authorize,
  immediate,
  confirm,
  action,
  isDestructive,
  permits,
} from "plggmatic/Declare/model/Action";
export {
  type Collection,
  collection,
  collectionById,
  actionById,
} from "plggmatic/Declare/model/Collection";
export {
  type MenuEntry,
  type Menu,
  menuEntry,
  menu,
} from "plggmatic/Declare/model/Menu";
export {
  type Declaration,
  declare,
} from "plggmatic/Declare/model/Declaration";

// --- Scheduler (ticket 09) ----------------------------
export {
  type Slot,
  type PendingAction,
  type Model as ScheduledModel,
  emptyModel,
  slotOf,
  choiceOf,
} from "plggmatic/Schedule/model/Model";
// The (view, typed params) core: the View vocabulary,
// the Navigate message it addresses, and the legacy
// lowering both ways (mission decision, 2026-07-12).
export {
  type View,
  type Binding,
  menuView,
  listView,
  detailView,
  menuView$,
  listView$,
  detailView$,
  binding,
} from "plggmatic/Schedule/model/View";
export {
  focusedView,
  sliceOf,
} from "plggmatic/Schedule/usecase/lower";
export {
  type SchedulerMsg,
  navigate,
  urlChanged,
  openMenu,
  select,
  queryInput,
  queryChoiceInput,
  requestAction,
  confirmAction,
  cancelAction,
  loaded,
  failed,
} from "plggmatic/Schedule/model/Msg";
export {
  type ConfirmPrompt,
  type ActionButton,
  type RowLink,
  type MenuLink,
  type QueryState,
  type QueryChoiceState,
  type DetailField,
  type Tile,
  type Level,
  type Scene,
  menuLevel$,
  listLevel$,
  boardLevel$,
  detailLevel$,
} from "plggmatic/Schedule/model/Scene";
export {
  type UrlSlice,
  parseUrl,
  toUrl as sceneToUrl,
} from "plggmatic/Schedule/usecase/codec";
export {
  type Scheduled,
  type Host,
  schedule,
} from "plggmatic/Schedule/usecase/schedule";

// The Flow tier (the DSL, its reader and interpreter) and
// the Catalog tier (Scene → the engine's tool catalog) are
// published on their own: `plggmatic/flow` and
// `plggmatic/catalog`. Flow depends on plgg-ir-language and
// plgg-ir-syntax; keeping it off the root keeps those out of
// every app that imports a component from here.

// --- plggmatic's historical root surface --------------
// Routed from the SPECIFIC themeToggle module (as the
// `/style` subpath does) so the root barrel does not
// close an import cycle through `styleEntry`.
export {
  type ThemeToggleProps,
  themeToggle,
  staticThemeToggle,
  themeToggleClass,
  sunClass,
  moonClass,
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
export {
  type Typesetting,
  defaultTypesetting,
  typesetCss,
  typesetInkCss,
} from "plggmatic/Style/model/typesetting";
export {
  type NavGroup,
  type SidebarNavProps,
  sidebarNav,
  sidebarNavClass,
  sidebarNavCss,
  sidebarNavRevealScript,
} from "plggmatic/Component/usecase/sidebarNav";
// The Pragmatic brand substance plggmatic owns (A3): the
// branded default Theme + palette-override API.
export {
  pragmaticTheme,
  pragmaticThemeWithPalette,
} from "plggmatic/brand";
export {
  type StripMetrics,
  type MenuTrack,
  type StripGeometry,
  stripMetrics,
  stripGeometry,
  stripVar,
  stripStyle,
  visibleColumnStart,
  reachableScroll,
} from "plggmatic/Layout";
export {
  type WorkspaceOptions,
  workspaceOptions,
  workspaceCss,
} from "plggmatic/Style/usecase/workspaceCss";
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
} from "plggmatic/Meta/model/classHooks";
export {
  type Span,
  revealTarget,
  glideEase,
} from "plggmatic/Layout";
export {
  type RevealOptions,
  revealOptions,
  revealColumn,
} from "plggmatic/Layout";
export {
  type WorkspaceState,
  type ColumnWidth,
  workspace,
  workspaceWith,
  pinnedPanel,
  browser,
  menuColumn,
  widthColumn,
} from "plggmatic/Layout";
export {
  type PreferenceStore,
  type PreferenceReader,
  type PreferenceWriter,
  readPreference,
  savePreference,
} from "plggmatic/Layout";
export {
  type ShareStep,
  type ShareOptions,
  shareOptions,
  shareCss,
} from "plggmatic/Style/usecase/shareCss";
export {
  shareClass,
  spanTwoClass,
  shareInsetVar,
  shareCardsClass,
} from "plggmatic/Meta/model/classHooks";
export { carouselCss } from "plggmatic/Style/usecase/carouselCss";
export {
  carouselPrevClass,
  carouselNextClass,
} from "plggmatic/Meta/model/classHooks";
export { carouselInitScript } from "plggmatic/Navigate";
export { codeCopyInitScript } from "plggmatic/Navigate";
export { connectorCopyInitScript } from "plggmatic/Navigate";
export {
  type ShellPage,
  type ShellProps,
  type ShellDrawer,
  shell,
  type ShellBrandProps,
  shellBrand,
  kitCss,
  kitSystemCss,
  kitTypesetCss,
  kitAppearanceCss,
  type KitPart,
  kitParts,
  systemCss,
  type Mark,
  type Appearance,
  monochrome,
  soft,
  appearanceCss,
  asAppearance,
} from "plggmatic/Shell";
export {
  shellClass,
  shellSideClass,
  shellHeadClass,
  shellTitleClass,
  shellBodyClass,
  shellBrandClass,
  shellBrandFullClass,
  shellBrandHomeClass,
  shellFoldClass,
  shellFootClass,
  shellPageClass,
  figurePageClass,
  figureBodyClass,
  shellNoteClass,
  shellRailClass,
  shellRailGroupClass,
  chromeLinksClass,
  chromeLinkClass,
  chromeLinkLabelClass,
  chromeLinkMarkClass,
  shellCaptionClass,
  shellSideLinkClass,
  docFootClass,
  docClass,
  codeCopyClass,
  shellMinAttr,
  shellBarClass,
  shellBarBrandClass,
  shellMenuButtonClass,
  shellMenuClass,
  shellMenuId,
  shellBackdropClass,
  shellOpenAttr,
  calloutClass,
  calloutTitleClass,
  type CalloutTone,
  calloutToneClass,
} from "plggmatic/Meta/model/classHooks";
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
export {
  propsClass,
  propClass,
  propLabelClass,
  propControlClass,
  switchClass,
  switchTrackClass,
  switchThumbClass,
  switchLabelClass,
} from "plggmatic/Meta/model/classHooks";
export {
  type SplitterProps,
  type TextRow,
  type RowListProps,
  type CodeInputProps,
  type StatusLineProps,
  splitter,
  rowList,
  codeInput,
  statusLine,
} from "plggmatic/Component/usecase/workbench";
export {
  splitterClass,
  rowsClass,
  rowsRowClass,
  codeInputClass,
  statusClass,
} from "plggmatic/Meta/model/classHooks";
export {
  type SplitProps,
  type SwatchProps,
  type PreviewProps,
  exampleBox,
  cluster,
  split,
  swatch,
  swatches,
  preview,
} from "plggmatic/Component/usecase/presenting";
export { siteCss } from "plggmatic/Shell/usecase/siteCss";
export {
  siteBodyClass,
  siteStripClass,
  siteSectionClass,
  siteFillClass,
  siteMainClass,
  siteBarHomeClass,
  siteBarNoteClass,
  siteDrawerNoteClass,
} from "plggmatic/Meta/model/classHooks";
export {
  iconButtonClass,
  iconButtonRoundClass,
} from "plggmatic/Meta/model/classHooks";
export {
  toolbarClass,
  toolGroupClass,
  toolClass,
  toolIconClass,
} from "plggmatic/Meta/model/classHooks";

// --- Basic parts: what stands in a column's body ---
export {
  type BadgeProps,
  type TagProps,
  type CardProps,
  type TableColumn,
  type DataTableProps,
  type DescItem,
  type EmptyStateProps,
  type ListItem,
  badge,
  tag,
  card,
  dataTable,
  descList,
  divider,
  avatar,
  codeBlock,
  diffBlock,
  emptyState,
  itemList,
} from "plggmatic/Component/usecase/display";
export {
  type AlertProps,
  type ProgressProps,
  type TooltipProps,
  alert,
  progress,
  spinner,
  skeleton,
  tooltip,
} from "plggmatic/Component/usecase/feedback";
export {
  alertClass,
  alertToneClass,
  alertTitleClass,
  alertBodyClass,
  alertNoticeClass,
  alertPanelClass,
} from "plggmatic/Meta/model/classHooks";
export {
  type Selectable,
  type TabsProps,
  type PaginationProps,
  type StepsProps,
  type AccordionItem,
  type MenuItem,
  type MenuProps,
  type IconButtonProps,
  tabs,
  pageNumbers,
  pagination,
  steps,
  accordion,
  type PopoverProps,
  type ToolButtonProps,
  type ToolGroupProps,
  type ToolbarProps,
  toolButton,
  toolGroup,
  toolbar,
  menuButton,
  iconButton,
  floatingIconButton,
  popover,
} from "plggmatic/Component/usecase/navigation";
export {
  type RadioGroupProps,
  type SegmentedProps,
  type NumberInputProps,
  type DateInputProps,
  type SearchFieldProps,
  type SliderProps,
  type FileInputProps,
  radioGroup,
  segmented,
  numberInput,
  dateInput,
  searchField,
  type SuggestInputProps,
  type CheckGroupProps,
  slider,
  fileInput,
  suggestInput,
  checkGroup,
  toggled,
} from "plggmatic/Component/usecase/choices";
export {
  type DrawerProps,
  type Sort,
  type SortColumn,
  type SortTableProps,
  type CalendarProps,
  drawer,
  sortedOn,
  sortedBy,
  sortTable,
  monthWeeks,
  calendar,
} from "plggmatic/Component/usecase/compound";
export { asOrigin } from "plggmatic/Joining/model/origin";
export {
  type JoiningPolicy,
  defineJoining,
  joiningDirectives,
  mayOpenColumn,
  mayHonourRequest,
  publicDocumentJoining,
} from "plggmatic/Joining/model/policy";
export {
  attachJoining,
  type JoiningAdapter,
} from "plggmatic/Joining/usecase/attachJoining";
export { joiningHeaders } from "plggmatic/Joining/model/policy";

export {
  type BrandName,
  brandMark,
} from "plggmatic/Component/usecase/brandMark";

export {
  docChromeCss,
  docChromeInitScript,
  docChromeClass,
} from "plggmatic/Shell/usecase/docChrome";
export { exampleClass } from "plggmatic/Meta/model/classHooks";
export {
  type ActionRow,
  actionList,
} from "plggmatic/Component/usecase/actionList";
export {
  type Exchange,
  type Reply,
  type ComposerTool,
  type ComposerProps,
  type PaletteOption,
  transcript,
  composer,
  palette,
} from "plggmatic/Component/usecase/conversation";
