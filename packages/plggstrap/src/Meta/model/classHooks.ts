import { type SoftStr } from "plgg";
import { cssPrefix } from "plggstrap/Meta/model/identity";

/**
 * **Every class hook plggstrap emits, in one place.**
 *
 * A hook that is not exported is not a contract. The
 * framework renders these names into a consumer's DOM, so
 * a consumer that wants to style one has to name it — and
 * a name typed by hand is a cross-package contract no
 * compiler checks: rename {@link cssPrefix} upstream and
 * the consumer keeps compiling while its pages quietly
 * lose their styling. `scripts/gate-framework-names.sh`
 * fails the build on a typed `pm-` literal in a consumer;
 * this module is what makes that gate satisfiable.
 *
 * **This is the single definition site.** The hooks that
 * already had homes next to their emitters
 * (`rowClass`/`colClass`/`paneClass` in `Layout`,
 * `themeToggleClass`/`sunClass`/`moonClass` in
 * `themeToggle`) now re-export from here rather than
 * deriving their own copy, so there is exactly one
 * definition per hook and no way for two spellings to
 * drift apart. The emitters below import these constants
 * instead of composing `${cssPrefix}-…` inline, which is
 * what makes "the framework renders it" and "the
 * framework guarantees it" the same fact.
 *
 * Grouped by the surface that emits them, and named
 * `<thing>Class` throughout.
 */

/** Derives one hook from the framework prefix. */
const hook = (name: string): SoftStr =>
  `${cssPrefix}-${name}`;

// --- Layout skeleton (Layout/usecase/combinators) ---

export const rowClass: SoftStr = hook("row");
export const colClass: SoftStr = hook("col");
export const paneClass: SoftStr = hook("pane");

// --- Strip chrome (Navigate/usecase/navigationScript) ---

/** A placed column's close control. */
export const foldClass: SoftStr = hook("fold");
/**
 * Set on a column the runtime is closing, for as long as
 * its leaving animation runs. A stylesheet animates on it;
 * with no animation the column is removed at once.
 */
export const leavingAttr: SoftStr = `data-${cssPrefix}-leaving`;
/**
 * Set on a column that was opened IN PLACE of another —
 * the reader chose a different link from the same column.
 * The strip's shape did not change, so a stylesheet should
 * not animate it as an arrival: the room was already there.
 */
export const replacingAttr: SoftStr = `data-${cssPrefix}-replacing`;
/**
 * Set on a link whose target is the column standing
 * immediately to the right of the link's own column: "this
 * is what opened that". Derived from the strip, not from
 * the click, so a reloaded or shared address marks it too.
 */
export const openedAttr: SoftStr = `data-${cssPrefix}-opened`;
/** The row naming every open column. */
export const trailClass: SoftStr = hook("trail");

// --- Property list (Component/usecase/properties) ---

/** A list of settings: one row per property. */
export const propsClass: SoftStr = hook("props");
/**
 * Set beside {@link propsClass}: names wrap instead of
 * being clipped, and long values keep their line breaks.
 */
export const propsWrapClass: SoftStr =
  hook("props-wrap");
/** One row: a name and the control that sets it. */
export const propClass: SoftStr = hook("prop");
/** The name in a property row. */
export const propLabelClass: SoftStr =
  hook("prop-label");
/** The control's place in a property row. */
export const propControlClass: SoftStr = hook(
  "prop-control",
);
/** An on/off switch. */
export const switchClass: SoftStr =
  hook("switch");
/** The switch's track. */
export const switchTrackClass: SoftStr = hook(
  "switch-track",
);
/** The switch's thumb. */
export const switchThumbClass: SoftStr = hook(
  "switch-thumb",
);
/** The word beside a switch saying which way it stands. */
export const switchLabelClass: SoftStr = hook(
  "switch-label",
);

// --- Shell (Shell/usecase/shell) ---

/** The frame of the framework's standard screen. */
export const shellClass: SoftStr = hook("shell");
/** The shell's pinned sidebar column. */
export const shellSideClass: SoftStr =
  hook("shell-side");
/** A column's head bar: what the column is called. */
export const shellHeadClass: SoftStr =
  hook("shell-head");
/** The name in a head bar. */
export const shellTitleClass: SoftStr = hook(
  "shell-title",
);
/** A column's body: the part that scrolls. */
export const shellBodyClass: SoftStr =
  hook("shell-body");
/** The product's name in the sidebar's head: the way home. */
export const shellBrandClass: SoftStr = hook(
  "shell-brand",
);
/** The full brand label, shown on the permanent sidebar. */
export const shellBrandFullClass: SoftStr = hook(
  "shell-brand-full",
);
/** The localized home label, shown inside the drawer. */
export const shellBrandHomeClass: SoftStr = hook(
  "shell-brand-home",
);
/** The control that folds the sidebar to a strip. */
export const shellFoldClass: SoftStr =
  hook("shell-fold");
/** The foot of the sidebar: the appearance toggle's place. */
export const shellFootClass: SoftStr =
  hook("shell-foot");
/** A document column of the shell. */
export const shellPageClass: SoftStr =
  hook("shell-page");
/** A document column's content: prose, figures, examples. */
export const docClass: SoftStr = hook("doc");
/** The button a document's code block offers to copy its
 * text with. */
export const codeCopyClass: SoftStr = hook(
  "doc-code-copy",
);
/**
 * A document column that is ONE FIGURE: the figure takes
 * the whole body, which neither pads nor scrolls it.
 */
export const figurePageClass: SoftStr = hook(
  "figure-page",
);
/** The figure's place in such a column. */
export const figureBodyClass: SoftStr = hook(
  "figure-body",
);
/**
 * The far-right chrome rail of the shell: a narrow bar of
 * controls and outside links, never navigation.
 */
export const shellRailClass: SoftStr =
  hook("shell-rail");
/** The stack of things a rail carries. */
export const shellRailGroupClass: SoftStr = hook(
  "shell-rail-group",
);
/** A run of links that leave the screen (a repository,
 * a profile). */
export const chromeLinksClass: SoftStr = hook(
  "chrome-links",
);
/** One such link. */
export const chromeLinkClass: SoftStr = hook(
  "chrome-link",
);
/** The words of one such link. */
export const chromeLinkLabelClass: SoftStr = hook(
  "chrome-link-label",
);
/** The mark of one such link, drawn instead of its
 * words (the link's aria-label names it). */
export const chromeLinkMarkClass: SoftStr = hook(
  "chrome-link-mark",
);
/** A line under the sidebar's head saying what the
 * product is. */
export const shellCaptionClass: SoftStr = hook(
  "shell-caption",
);
/** A single link closing the sidebar. */
export const shellSideLinkClass: SoftStr = hook(
  "shell-side-link",
);
/** The closing line of a document column. */
export const docFootClass: SoftStr =
  hook("doc-foot");
/** A line beside the name in a head bar, saying what it is. */
export const shellNoteClass: SoftStr =
  hook("shell-note");
/**
 * Set on the shell (or any ancestor, `<html>` included)
 * while its sidebar is folded.
 */
export const shellMinAttr: SoftStr = `data-${cssPrefix}-shell-min`;

/**
 * The bar a narrow window shows above the strip: the menu
 * control and the product's name.
 */
export const shellBarClass: SoftStr =
  hook("shell-bar");
/** The product's name in that bar: the way home. */
export const shellBarBrandClass: SoftStr = hook(
  "shell-bar-brand",
);
/** The control that opens the sidebar as a drawer. */
export const shellMenuButtonClass: SoftStr = hook(
  "shell-menu-btn",
);
/**
 * The hidden checkbox that holds the drawer's state on a
 * page with no program: its label is the menu control,
 * and the stylesheet reads `:checked`.
 */
export const shellMenuClass: SoftStr =
  hook("shell-menu");
/** That checkbox's id, which its labels point at. */
export const shellMenuId: SoftStr = `${cssPrefix}-shell-menu`;
/** What dims the page behind an open drawer. */
export const shellBackdropClass: SoftStr = hook(
  "shell-backdrop",
);
/**
 * Set on the shell while its drawer is open, by a program
 * that holds that state itself (the alternative to the
 * checkbox).
 */
export const shellOpenAttr: SoftStr = `data-${cssPrefix}-shell-open`;

/**
 * A callout in a page's prose: a boxed aside — a note, a
 * tip, a warning. {@link calloutToneClass} says which.
 */
export const calloutClass: SoftStr =
  hook("callout");
/** A callout's heading line. */
export const calloutTitleClass: SoftStr = hook(
  "callout-title",
);
/** The tones a callout comes in. */
export type CalloutTone =
  | "info"
  | "note"
  | "tip"
  | "warning"
  | "danger";
/** The class that gives a callout its tone. */
export const calloutToneClass = (
  tone: CalloutTone,
): SoftStr => hook("callout-" + tone);

// --- Shared strip (Style/usecase/shareCss) ---

/** A strip whose document columns share the room. */
export const shareClass: SoftStr = hook("share");
/** A document column that takes two columns' worth. */
export const spanTwoClass: SoftStr =
  hook("span-2");
/**
 * The custom property a host sets on a shared strip to
 * the width pinned over it (a sticky sidebar), so the
 * columns divide only the room that is left.
 */
export const shareInsetVar: SoftStr = `--${cssPrefix}-share-inset`;
/**
 * A shared strip whose columns stand as cards on a tinted
 * ground, each framed and rounded. The space between and
 * around them is the theme's `column-gap`.
 */
export const shareCardsClass: SoftStr = hook(
  "share-cards",
);

/** The control that brings the previous column into view. */
export const carouselPrevClass: SoftStr = hook(
  "carousel-prev",
);
/** The control that brings the next column into view. */
export const carouselNextClass: SoftStr = hook(
  "carousel-next",
);

// --- Workspace (Layout/usecase/workspace) ---

/** The frame a pinned panel and a strip share. */
export const workspaceClass: SoftStr =
  hook("workspace");
/** The panel pinned to the frame's left edge. */
export const pinnedClass: SoftStr =
  hook("pinned");
/** The strip beside the pinned panel: menu, columns, seam. */
export const browserClass: SoftStr =
  hook("browser");
/** The strip's menu track. */
export const menuClass: SoftStr = hook("menu");
/** The spacer after the last column. */
export const seamClass: SoftStr = hook("seam");
/** Set on the workspace while its menu is shown. */
export const menuOpenAttr: SoftStr = `data-${cssPrefix}-menu-open`;
/** Set on the workspace while its menu is a narrow rail. */
export const menuCompactAttr: SoftStr = `data-${cssPrefix}-menu-compact`;
/** Set on the workspace when the window holds one column. */
export const phoneAttr: SoftStr = `data-${cssPrefix}-phone`;
/**
 * Set on the workspace while the framework itself is
 * scrolling it, so a stylesheet can lift scroll-snap for
 * the length of the glide.
 */
export const programmaticScrollAttr: SoftStr = `data-${cssPrefix}-programmatic-scroll`;
/** A strip column's width kind (`fit`/`wide`/`read`). */
export const widthAttr: SoftStr = `data-${cssPrefix}-width`;

// --- Sidebar (Component/usecase/sidebarNav) ---

/** The sidebar's `<nav>`. */
export const navClass: SoftStr = hook("nav");
/** The sidebar counting its rows 01, 02, …. */
export const navNumberedClass: SoftStr = hook(
  "nav-numbered",
);
/** One titled group of rows. */
export const navGroupClass: SoftStr =
  hook("nav-group");
/** A group's title (its `<summary>` when it toggles). */
export const navGroupTitleClass: SoftStr = hook(
  "nav-group-title",
);
/** A row that is a link. */
export const navLinkClass: SoftStr =
  hook("nav-link");
/**
 * The words of a row, apart from the row itself: what an
 * appearance marks when the row is the current one.
 */
export const navLabelClass: SoftStr =
  hook("nav-label");
/** A row that is plain text. */
export const navFlatClass: SoftStr =
  hook("nav-flat");
/** A nested group inside a group. */
export const navSubgroupClass: SoftStr = hook(
  "nav-subgroup",
);
/** A nested group's title. */
export const navSubgroupHeadClass: SoftStr = hook(
  "nav-subgroup-head",
);
export const navSubgroupTitleClass: SoftStr =
  hook("nav-subgroup-title");

// --- Appearance toggle (Component/usecase/themeToggle) ---

export const themeToggleClass: SoftStr = hook(
  "theme-toggle",
);
export const sunClass: SoftStr = hook("sun");
export const moonClass: SoftStr = hook("moon");

// --- Language switch (Component/usecase/languageMenu) ---

export const languageMenuClass: SoftStr =
  hook("lang");
export const languageToggleClass: SoftStr = hook(
  "lang-toggle",
);
export const languageListClass: SoftStr =
  hook("lang-list");
export const languageOptionClass: SoftStr = hook(
  "lang-option",
);

// --- Connector menu (Component/usecase/connectorMenu) ---

export const connectorMenuClass: SoftStr =
  hook("connector");
export const connectorToggleClass: SoftStr = hook(
  "connector-toggle",
);
export const connectorPanelClass: SoftStr = hook(
  "connector-panel",
);
export const connectorFieldClass: SoftStr = hook(
  "connector-field",
);
export const connectorCopyClass: SoftStr = hook(
  "connector-copy",
);
export const connectorLinksClass: SoftStr = hook(
  "connector-links",
);

export const headingAnchorClass: SoftStr = hook(
  "heading-anchor",
);

// --- Previous / next page (Component/usecase/docPager) ---

export const docPagerClass: SoftStr =
  hook("docpager");
export const docPagerLinkClass: SoftStr = hook(
  "docpager-link",
);
export const docPagerDirClass: SoftStr = hook(
  "docpager-dir",
);
export const docPagerTitleClass: SoftStr = hook(
  "docpager-title",
);

// --- Product-page opening (Component/usecase/hero) ---

export const heroClass: SoftStr = hook("hero");
export const heroNameClass: SoftStr =
  hook("hero-name");
export const heroTaglineClass: SoftStr = hook(
  "hero-tagline",
);
export const heroTextClass: SoftStr =
  hook("hero-text");
export const heroActionsClass: SoftStr = hook(
  "hero-actions",
);
export const heroActionClass: SoftStr = hook(
  "hero-action",
);
export const heroActionPrimaryClass: SoftStr =
  hook("hero-action-primary");
export const heroInstallClass: SoftStr = hook(
  "hero-install",
);

// --- Buttons, shared by the form view, the renderers ---
// --- and the confirm dialog ---

export const btnClass: SoftStr = hook("btn");
export const btnOutlineClass: SoftStr = hook(
  "btn-outline",
);
export const btnPrimaryClass: SoftStr = hook(
  "btn-primary",
);
/** A quiet action that reads as a link: an underlined word, no box. */
export const btnLinkClass: SoftStr =
  hook("btn-link");
/**
 * A button pinned to its positioned surface's bottom-right
 * corner; `--corner-right` and `--corner-bottom` move it off
 * whatever already sits there.
 */
export const btnCornerClass: SoftStr =
  hook("btn-corner");
export const btnDangerClass: SoftStr =
  hook("btn-danger");
export const actionsEndClass: SoftStr = hook(
  "actions-end",
);
export const actionsClass: SoftStr =
  hook("actions");
export const disabledClass: SoftStr =
  hook("disabled");

// --- Confirm dialog (Component/usecase/confirmDialog) ---

export const modalClass: SoftStr = hook("modal");
export const backdropClass: SoftStr =
  hook("backdrop");
export const dialogClass: SoftStr =
  hook("dialog");
export const dialogTitleClass: SoftStr = hook(
  "dialog-title",
);
export const dialogActionsClass: SoftStr = hook(
  "dialog-actions",
);

// --- Toasts (Component/usecase/toast). A toast's tone ---
// --- hook is derived, since the tone is a value ---

export const toasterClass: SoftStr =
  hook("toaster");
export const toastClass: SoftStr = hook("toast");
export const toastCloseClass: SoftStr = hook(
  "toast-close",
);

/**
 * The tone modifier a toast carries beside
 * {@link toastClass} — `pm-toast-success`,
 * `pm-toast-danger`, and so on. A function rather than a
 * constant because the tone is a value, and a consumer
 * styling one tone should still not have to spell the
 * prefix.
 */
export const toastToneClass = (
  tone: SoftStr,
): SoftStr => hook(`toast-${tone}`);

// --- Form controls (Component/usecase/{textInput, ---
// --- textArea, selectInput, checkbox}, Form/usecase) ---

export const formClass: SoftStr = hook("form");
/** A framed group of fields (a native fieldset). */
export const fieldsetClass: SoftStr =
  hook("fieldset");
export const fieldsClass: SoftStr =
  hook("fields");
export const fieldClass: SoftStr = hook("field");
export const fieldLabelClass: SoftStr = hook(
  "field-label",
);
export const fieldRequiredClass: SoftStr = hook(
  "field-required",
);
export const fieldErrorClass: SoftStr = hook(
  "field-error",
);
export const fieldValueClass: SoftStr = hook(
  "field-value",
);
export const inputClass: SoftStr = hook("input");
export const checkClass: SoftStr = hook("check");
export const checkboxClass: SoftStr =
  hook("checkbox");
export const checkLabelClass: SoftStr = hook(
  "check-label",
);

// --- Typed field renderings (Render/usecase/parts) ---

export const fieldNumClass: SoftStr =
  hook("field-num");
export const fieldFlagClass: SoftStr =
  hook("field-flag");
export const fieldMomentClass: SoftStr = hook(
  "field-moment",
);
export const fieldRefClass: SoftStr =
  hook("field-ref");
export const fieldMediaClass: SoftStr = hook(
  "field-media",
);

// --- Column head (Component/usecase/colHead) ---

export const colHeadClass: SoftStr =
  hook("colhead");
export const colHeadTitleClass: SoftStr = hook(
  "colhead-title",
);
export const colHeadLinkClass: SoftStr = hook(
  "colhead-link",
);

// --- Breadcrumbs (Component/usecase/breadcrumb) ---

export const crumbsClass: SoftStr =
  hook("crumbs");
export const crumbHereClass: SoftStr =
  hook("crumb-here");
export const crumbLinkClass: SoftStr =
  hook("crumb-link");
export const crumbSepClass: SoftStr =
  hook("crumb-sep");

// --- Renderers (Render/usecase/{parts, singleColumn, ---
// --- multiColumn}) ---

export const schedulerClass: SoftStr =
  hook("scheduler");
export const singleClass: SoftStr =
  hook("single");
export const backClass: SoftStr = hook("back");
export const hintClass: SoftStr = hook("hint");
export const errorClass: SoftStr = hook("error");
export const menuBodyClass: SoftStr =
  hook("menu-body");
export const listClass: SoftStr = hook("list");
export const listItemClass: SoftStr =
  hook("list-item");
export const listActionsClass: SoftStr = hook(
  "list-actions",
);
export const listActionClass: SoftStr = hook(
  "list-action",
);
export const rowLinkClass: SoftStr =
  hook("row-link");
export const boardClass: SoftStr = hook("board");
export const tileClass: SoftStr = hook("tile");
export const tileBodyClass: SoftStr =
  hook("tile-body");
export const tileLinkClass: SoftStr =
  hook("tile-link");
export const tileLabelClass: SoftStr =
  hook("tile-label");
export const tileCaptionClass: SoftStr = hook(
  "tile-caption",
);
export const queryClass: SoftStr = hook("query");
export const queryChoiceClass: SoftStr = hook(
  "query-choice",
);

/**
 * A plggstrap CSS custom property, by name:
 * `cssVar("surface")` → `--pm-surface`.
 *
 * The colour tokens the emitters write are read back by a
 * consumer's own stylesheet, so the `--pm-*` namespace is
 * as much a contract as the class hooks — and spelling it
 * by hand has the same failure mode. Distinct from
 * `colorVar`, which yields the `var(--pm-…)` REFERENCE for
 * a `Color` under a `Theme`; this is the bare property
 * name, for a consumer composing raw CSS text.
 */
export const cssVar = (name: SoftStr): SoftStr =>
  `--${cssPrefix}-${name}`;

/**
 * A reference to a plggstrap custom property:
 * `cssVarRef("surface")` → `var(--pm-surface)`. The form a
 * consumer's CSS declaration actually wants.
 */
export const cssVarRef = (
  name: SoftStr,
): SoftStr => `var(${cssVar(name)})`;

/**
 * A class SELECTOR for a hook: `selector(paneClass)` →
 * `.pm-pane`. Sugar for a consumer writing a stylesheet as
 * a template string, where `.${paneClass}` reads worse
 * than the call.
 */
export const selector = (
  hookClass: SoftStr,
): SoftStr => `.${hookClass}`;

// --- Basic parts (Component/usecase/{display,feedback,navigation,choices}) ---

/** A small mark of state or count. */
export const badgeClass: SoftStr = hook("badge");
/** A badge in a semantic tone. */
export const badgeToneClass = (
  tone: SoftStr,
): SoftStr => hook(`badge-${tone}`);
/** A label of classification, removable or not. */
export const tagClass: SoftStr = hook("tag");
/** The control that removes a tag. */
export const tagRemoveClass: SoftStr =
  hook("tag-remove");
/** One bounded group of content. */
export const cardClass: SoftStr = hook("card");
export const cardHeadClass: SoftStr =
  hook("card-head");
export const cardBodyClass: SoftStr =
  hook("card-body");
export const cardFootClass: SoftStr =
  hook("card-foot");
/** The scrolling frame of a data table. */
export const tableWrapClass: SoftStr =
  hook("table-wrap");
/** A table of rows and columns. */
export const tableClass: SoftStr = hook("table");
/** A cell holding a number, set to the right. */
export const numericClass: SoftStr = hook("num");
/** Pairs of a term and its value. */
export const descClass: SoftStr = hook("desc");
/** A line between two groups. */
export const dividerClass: SoftStr =
  hook("divider");
/** The round mark of a person or a thing. */
export const avatarClass: SoftStr =
  hook("avatar");
/** Source shown as written. */
export const codeBlockClass: SoftStr =
  hook("code");
/** One line of a code block drawn as a diff. */
export const codeLineClass: SoftStr =
  hook("code-line");
/** A diff line that adds. */
export const codeAddClass: SoftStr =
  hook("code-add");
/** A diff line that removes. */
export const codeDelClass: SoftStr =
  hook("code-del");
/** A diff hunk header (`@@ … @@`). */
export const codeHunkClass: SoftStr =
  hook("code-hunk");
/** What stands where there is nothing yet. */
export const emptyClass: SoftStr = hook("empty");
export const emptyTitleClass: SoftStr = hook(
  "empty-title",
);
/** A list of rows of one shape. */
export const itemsClass: SoftStr = hook("items");
/** A list of rows that each open something. */
export const actionListClass: SoftStr = hook(
  "actions-list",
);
/** One row of an action list: a button. */
export const actionClass: SoftStr =
  hook("action");
/** The row's name, cut to one line. */
export const actionTitleClass: SoftStr = hook(
  "action-title",
);
/** What stands at the row's end: a time, a length. */
export const actionMetaClass: SoftStr = hook(
  "action-meta",
);
/** A quiet line under the row's name. */
export const actionNoteClass: SoftStr = hook(
  "action-note",
);
/** A row laid out as cells: status, name, detail, meta. */
export const actionCellsClass: SoftStr = hook(
  "action-cells",
);
/** One cell of a cell row, cut to one line. */
export const actionCellClass: SoftStr = hook(
  "action-cell",
);
/** A cell set in the code face. */
export const actionCodeClass: SoftStr = hook(
  "action-code",
);
/** The cell saying how the action went. */
export const actionStatusClass: SoftStr = hook(
  "action-status",
);
/** A row whose action failed. */
export const actionFailedClass: SoftStr = hook(
  "action-failed",
);
export const itemsRowClass: SoftStr =
  hook("items-row");
export const itemsTitleClass: SoftStr = hook(
  "items-title",
);
export const itemsNoteClass: SoftStr =
  hook("items-note");
export const itemsTrailClass: SoftStr = hook(
  "items-trail",
);

/** A notice set in the page. */
export const alertNoticeClass: SoftStr = hook(
  "alert-notice",
);
export const alertPanelClass: SoftStr = hook(
  "alert-panel",
);
export const alertBodyClass: SoftStr =
  hook("alert-body");
export const alertClass: SoftStr = hook("alert");
export const alertToneClass = (
  tone: SoftStr,
): SoftStr => hook(`alert-${tone}`);
export const alertTitleClass: SoftStr = hook(
  "alert-title",
);
/** How far a task has come. */
export const progressClass: SoftStr =
  hook("progress");
export const progressTrackClass: SoftStr = hook(
  "progress-track",
);
export const progressBarClass: SoftStr = hook(
  "progress-bar",
);
/** Set on a progress whose end is not known. */
export const busyAttr: SoftStr = `data-${cssPrefix}-busy`;
/** The turning mark of waiting. */
export const spinnerClass: SoftStr =
  hook("spinner");
export const spinnerMarkClass: SoftStr = hook(
  "spinner-mark",
);
/** The shape of content that has not come yet. */
export const skeletonClass: SoftStr =
  hook("skeleton");
export const skeletonLineClass: SoftStr = hook(
  "skeleton-line",
);
/** Carries the short text shown on hover or focus. */
export const tipAttr: SoftStr = `data-${cssPrefix}-tip`;
export const tipClass: SoftStr = hook("tip");

/** A row of tabs. */
export const tabsClass: SoftStr = hook("tabs");
export const tabClass: SoftStr = hook("tab");
/** The row of page numbers. */
export const pagerClass: SoftStr = hook("pager");
export const pagerItemClass: SoftStr =
  hook("pager-item");
/** The steps of a procedure. */
export const stepsClass: SoftStr = hook("steps");
export const stepClass: SoftStr = hook("step");
/** Sections that open and close under their headings. */
export const accordionClass: SoftStr =
  hook("accordion");
export const accordionItemClass: SoftStr = hook(
  "accordion-item",
);
export const accordionBodyClass: SoftStr = hook(
  "accordion-body",
);
/** A button that lets a list of choices down. */
export const menuButtonClass: SoftStr = hook(
  "menu-button",
);
export const menuListClass: SoftStr =
  hook("menu-list");
export const menuItemClass: SoftStr =
  hook("menu-item");
/** A button of a glyph alone. */
export const iconButtonClass: SoftStr =
  hook("icon-btn");

/** A group of radio buttons. */
export const radiosClass: SoftStr =
  hook("radios");
export const radioClass: SoftStr = hook("radio");
/** Two to four choices side by side, one pressed. */
export const segmentedClass: SoftStr =
  hook("segmented");
export const segmentClass: SoftStr =
  hook("segment");
/** A value within a range. */
export const rangeClass: SoftStr = hook("range");
export const rangeValueClass: SoftStr = hook(
  "range-value",
);
/** A field with a mark before its input. */
export const searchClass: SoftStr =
  hook("search");

/** A button that lets a small panel down. */
export const popoverClass: SoftStr =
  hook("popover");
export const popoverBodyClass: SoftStr = hook(
  "popover-body",
);
/** A panel that comes in from an edge, over the page. */
export const drawerClass: SoftStr =
  hook("drawer");
export const drawerHeadClass: SoftStr = hook(
  "drawer-head",
);
export const drawerBodyClass: SoftStr = hook(
  "drawer-body",
);
/** Says which edge a drawer comes in from. */
export const sideAttr: SoftStr = `data-${cssPrefix}-side`;
/** Several of a few choices, all of them in view. */
export const checksClass: SoftStr =
  hook("checks");
export const checksItemClass: SoftStr = hook(
  "checks-item",
);
/** A column heading that orders the table. */
export const sortClass: SoftStr = hook("sort");
/** A month, a day to a cell. */
export const calendarClass: SoftStr =
  hook("calendar");
export const calendarHeadClass: SoftStr = hook(
  "calendar-head",
);
export const calendarGridClass: SoftStr = hook(
  "calendar-grid",
);
export const calendarDayClass: SoftStr = hook(
  "calendar-day",
);

/** A row of controls that act on one thing. */
export const toolbarClass: SoftStr =
  hook("toolbar");
/** Controls of a toolbar that belong together, joined. */
export const toolGroupClass: SoftStr =
  hook("tool-group");
/** One control of a toolbar. */
export const toolClass: SoftStr = hook("tool");
/** Set on a tool drawn as a glyph alone. */
export const toolIconClass: SoftStr =
  hook("tool-icon");

/** The boundary between two panes, dragged to size them. */
export const splitterClass: SoftStr =
  hook("splitter");
/** Rows of text, one of them chosen. */
export const rowsClass: SoftStr = hook("rows");
export const rowsRowClass: SoftStr =
  hook("rows-row");
/** A field for code: fixed-pitch, unwrapped. */
export const codeInputClass: SoftStr =
  hook("code-input");
/** The line a surface says its state on. */
export const statusClass: SoftStr =
  hook("status");

/** The box a thing is shown in, apart from the page. */
export const exampleClass: SoftStr =
  hook("example");
export const exampleItemClass: SoftStr = hook(
  "example-item",
);
/** Things side by side, wrapping when they do not fit. */
export const clusterClass: SoftStr =
  hook("cluster");
/** Two panes with a boundary between them. */
export const splitClass: SoftStr = hook("split");
export const splitPaneClass: SoftStr =
  hook("split-pane");
/** A colour, shown with its name. */
export const swatchesClass: SoftStr =
  hook("swatches");
export const swatchClass: SoftStr =
  hook("swatch");
export const swatchChipClass: SoftStr = hook(
  "swatch-chip",
);
/** Another page, shown in a titled frame. */
export const previewClass: SoftStr =
  hook("preview");
export const previewBarClass: SoftStr = hook(
  "preview-bar",
);

/** The body of a page of a site of documents. */
export const siteBodyClass: SoftStr =
  hook("site");
/** The strip of such a site. */
export const siteStripClass: SoftStr =
  hook("site-strip");
/** The column a drilled section's contents stand in. */
export const siteSectionClass: SoftStr = hook(
  "site-section",
);
/** A page that shares the width with its neighbours. */
export const siteFillClass: SoftStr =
  hook("site-fill");
/** The main content of a page column. */
export const siteMainClass: SoftStr =
  hook("site-main");
/** The site's name on a narrow window's bar. */
export const siteBarHomeClass: SoftStr = hook(
  "site-bar-home",
);
/** What the page is about, on a narrow window's bar. */
export const siteBarNoteClass: SoftStr = hook(
  "site-bar-note",
);
/** The same words, in the drawer. */
export const siteDrawerNoteClass: SoftStr = hook(
  "site-drawer-note",
);

/** Set on an icon button that floats over what it acts
 * on: round, and lifted off it. */
export const iconButtonRoundClass: SoftStr = hook(
  "icon-btn-round",
);

// --- Conversation (Component/usecase/partsCss "conversation") ---

/** The scrolling run of a conversation. */
export const transcriptClass: SoftStr =
  hook("transcript");
/** One request and what answered it. */
export const exchangeClass: SoftStr =
  hook("exchange");
/** What the person said: a filled block on the right. */
export const saidClass: SoftStr = hook("said");
/** Who said it, over the words. */
export const saidLabelClass: SoftStr =
  hook("said-label");
/** Words passed on from elsewhere (a parent), set quiet. */
export const saidQuotedClass: SoftStr = hook(
  "said-quoted",
);
/** One reply: a framed card, selectable when it carries data-unit. */
export const replyClass: SoftStr = hook("reply");
/** One section of a reply. */
export const replyPartClass: SoftStr =
  hook("reply-part");
/** The small label over a section. */
export const replyLabelClass: SoftStr = hook(
  "reply-label",
);
/** The reply's header line, a button when it opens its operations. */
export const replyHeadClass: SoftStr =
  hook("reply-head");
/** Who replied. */
export const replyWhoClass: SoftStr =
  hook("reply-who");
/** What the header opens, at its end. */
export const replyOpsClass: SoftStr =
  hook("reply-ops");
/** The reply's foot line: usage, then actions. */
export const replyFootClass: SoftStr =
  hook("reply-foot");
/** What the reply took, cut to one line. */
export const replyUsageClass: SoftStr = hook(
  "reply-usage",
);
/** Markdown written by a model: compact reading type. */
export const proseClass: SoftStr = hook("prose");
/** The input frame: the text above, a bar below. */
export const composerClass: SoftStr =
  hook("composer");
/** The band holding the composer at a work area's foot. */
export const composerDockClass: SoftStr = hook(
  "composer-dock",
);
/** The composer's text box. */
export const composerInputClass: SoftStr = hook(
  "composer-input",
);
/** The composer's bar of settings and actions. */
export const composerBarClass: SoftStr = hook(
  "composer-bar",
);
/** A small setting on the bar. */
export const composerToolClass: SoftStr = hook(
  "composer-tool",
);
/** Space that pushes what follows to the bar's end. */
export const composerGapClass: SoftStr = hook(
  "composer-gap",
);
/** A quiet note on the bar (a path). */
export const composerNoteClass: SoftStr = hook(
  "composer-note",
);
/** The one send action. */
export const composerSendClass: SoftStr = hook(
  "composer-send",
);
/** The stop action; hidden while disabled. */
export const composerStopClass: SoftStr = hook(
  "composer-stop",
);
/** A composer that waits alone on an empty page: a taller box. */
export const composerRoomyClass: SoftStr = hook(
  "composer-roomy",
);
/** Suggestions for what is typed: a listbox. */
export const paletteClass: SoftStr =
  hook("palette");
/** A palette laid over the page instead of in the flow. */
export const paletteOverClass: SoftStr = hook(
  "palette-over",
);
/** One suggestion: its name and what it does. */
export const paletteOptionClass: SoftStr = hook(
  "palette-option",
);
/** The suggestion's name, in the code face. */
export const paletteNameClass: SoftStr = hook(
  "palette-name",
);
/** What the suggestion does. */
export const paletteDescClass: SoftStr = hook(
  "palette-desc",
);

// --- Graph, embed, workbench (Component/usecase/partsCss) ---

/** A scroll box holding a graph drawing. */
export const graphClass: SoftStr = hook("graph");
/** The drawing itself. */
export const graphSvgClass: SoftStr =
  hook("graph-svg");
/** A draggable node: no touch scrolling. */
export const graphDragClass: SoftStr =
  hook("graph-drag");
/** One node; set --pm-graph-tone for its edge colour. */
export const graphNodeClass: SoftStr =
  hook("graph-node");
/** The node that is running now. */
export const graphCurrentClass: SoftStr = hook(
  "graph-current",
);
/** The node that is chosen. */
export const graphSelectedClass: SoftStr = hook(
  "graph-selected",
);
/** A link between nodes. */
export const graphEdgeClass: SoftStr =
  hook("graph-edge");
/** A dependency link, dashed. */
export const graphEdgeSoftClass: SoftStr = hook(
  "graph-edge-soft",
);
/** A link's label, haloed against the ground. */
export const graphLabelClass: SoftStr = hook(
  "graph-label",
);
/** The text inside a node. */
export const graphBodyClass: SoftStr =
  hook("graph-body");
/** A node's identifier. */
export const graphIdClass: SoftStr =
  hook("graph-id");
/** An off-screen box used to measure node text. */
export const graphMeasureClass: SoftStr = hook(
  "graph-measure",
);
/** A view from elsewhere shown in place. */
export const embedClass: SoftStr = hook("embed");
/** The line over an embedded view. */
export const embedNoteClass: SoftStr =
  hook("embed-note");
/** The embedded frame. */
export const embedFrameClass: SoftStr = hook(
  "embed-frame",
);
/** An embedded frame without a border. */
export const embedBareClass: SoftStr =
  hook("embed-bare");
/** An embedded view taking the whole screen. */
export const embedFullClass: SoftStr =
  hook("embed-full");
/** On body while a view is full screen: everything else hides. */
export const embedOpenClass: SoftStr =
  hook("embed-open");
/** The way out of a full-screen view. */
export const embedCloseClass: SoftStr = hook(
  "embed-close",
);
/** The scroller holding a strip of columns. */
export const stripViewportClass: SoftStr = hook(
  "strip-viewport",
);
/** A strip of columns side by side. */
export const stripClass: SoftStr = hook("strip");
/** A marker the strip scrolls into view. */
export const stripRevealClass: SoftStr = hook(
  "strip-reveal",
);
/** One column in the strip. */
export const stripColumnClass: SoftStr = hook(
  "strip-column",
);
/** A column whose body fills it (no padding, no measure). */
export const stripWideClass: SoftStr =
  hook("strip-wide");
/** A column whose body has no padding. */
export const stripFlushClass: SoftStr = hook(
  "strip-flush",
);
/** A column whose body clips sideways. */
export const stripFillClass: SoftStr =
  hook("strip-fill");
/** A column that fades in when it opens. */
export const stripFadeClass: SoftStr =
  hook("strip-fade");
/** On a phone, the bar naming the one shown column. */
export const stripBarClass: SoftStr =
  hook("strip-bar");
/** The column's name in the strip bar. */
export const stripBarTitleClass: SoftStr = hook(
  "strip-bar-title",
);
/** A column title that is also a button. */
export const titleButtonClass: SoftStr = hook(
  "title-button",
);
/** A work area that can be empty; data-pm-empty centres it. */
export const stageClass: SoftStr = hook("stage");
/** Shown only while the stage has content. */
export const stageBusyClass: SoftStr =
  hook("stage-busy");
/** Shown only while the stage is empty. */
export const stageIdleClass: SoftStr =
  hook("stage-idle");
/** Kept to a reading width while the stage is empty. */
export const stageMeasureClass: SoftStr = hook(
  "stage-measure",
);
/** The product's name over an empty stage. */
export const stageTitleClass: SoftStr = hook(
  "stage-title",
);
/** Recent work under an empty stage. */
export const stageRecentClass: SoftStr = hook(
  "stage-recent",
);
/** A thin line of reference facts over a work area. */
export const statuslineClass: SoftStr =
  hook("statusline");
/** The figures on the status line. */
export const statuslineMeterClass: SoftStr = hook(
  "statusline-meter",
);
/** Hidden on narrower screens (always shown in a drop panel). */
export const wideOnlyClass: SoftStr =
  hook("wide-only");
/** Shown on phones only. */
export const narrowOnlyClass: SoftStr = hook(
  "narrow-only",
);
/** A panel dropped from the top end of its area. */
export const dropClass: SoftStr = hook("drop");
/** One action in a drop panel. */
export const dropItemClass: SoftStr =
  hook("drop-item");
/** A control floating at the area's lower end. */
export const floatEndClass: SoftStr =
  hook("float-end");
/** Fields in it take the full width. */
export const fillClass: SoftStr = hook("fill");
/** A host for field grids, sized by its own width. */
export const fieldGridsClass: SoftStr = hook(
  "field-grids",
);
/** A row of fields, one column, separated from the next. */
export const fieldGridClass: SoftStr =
  hook("field-grid");
/** A field grid of three columns where there is room. */
export const fieldGrid3Class: SoftStr = hook(
  "field-grid-3",
);
/** The caption line of a field grid. */
export const fieldGridCaptionClass: SoftStr =
  hook("field-grid-caption");
/** A host for a split, sized by its own width. */
export const halvesHostClass: SoftStr = hook(
  "halves-host",
);
/** Two halves side by side where there is room. */
export const halvesClass: SoftStr =
  hook("halves");
/** A table of named facts: name column, then value. */
export const tableFactsClass: SoftStr = hook(
  "table-facts",
);
/** Scroll sideways instead of wrapping. */
export const scrollXClass: SoftStr =
  hook("scroll-x");
/** A bounded box that scrolls. */
export const scrollYClass: SoftStr =
  hook("scroll-y");
/** Keep line breaks, wrap anywhere. */
export const preWrapClass: SoftStr =
  hook("pre-wrap");
/** Keep on one line. */
export const nowrapClass: SoftStr =
  hook("nowrap");
/** Inline. */
export const inlineClass: SoftStr =
  hook("inline");
/** Block. */
export const blockClass: SoftStr = hook("block");
/** Pushed to the end of its row. */
export const endClass: SoftStr = hook("end");
/** Takes a whole line of its wrapping row. */
export const wrapFullClass: SoftStr =
  hook("wrap-full");
/** Items aligned to the end. */
export const alignEndClass: SoftStr =
  hook("align-end");
/** Items aligned on the baseline. */
export const alignBaseClass: SoftStr =
  hook("align-base");
/** Items centred across. */
export const alignCenterClass: SoftStr = hook(
  "align-center",
);
/** Aligned to the start. */
export const selfStartClass: SoftStr =
  hook("self-start");
/** Raw machine text, small mono. */
export const rawClass: SoftStr = hook("raw");
/** A disclosure drawn as a box: closed, an outlined box with its name; open, that box around its content. */
export const disclosureClass: SoftStr =
  hook("disclosure");
/** A strip whose columns stand apart as cards on a grey ground. */
export const stripCardsClass: SoftStr = hook(
  "strip-cards",
);
/** A band at the top of a stage that holds facts and scrolls within a share of the height. */
export const stageTopClass: SoftStr =
  hook("stage-top");
/** A word coloured by its data-pm-state: running, completed, failed or timed_out. */
export const stateClass: SoftStr = hook("state");
/** No focus rings inside it. */
export const noRingClass: SoftStr =
  hook("no-ring");
/** Hidden once the screen is wide (1280px and up). */
export const compactOnlyClass: SoftStr = hook(
  "compact-only",
);
/** A disclosure that is always open and shows no name: its content stands on its own. */
export const disclosureFlatClass: SoftStr = hook(
  "disclosure-flat",
);
/** A disclosure whose name is a quiet line rather than a box. */
export const disclosureQuietClass: SoftStr = hook(
  "disclosure-quiet",
);
/** Takes the room left in its row. */
export const growClass: SoftStr = hook("grow");
/** A small outlined action. */
export const btnSmClass: SoftStr = hook("btn-sm");
/** Monospaced type. */
export const monoClass: SoftStr = hook("mono");
/** A monospaced heading banner that keeps its lines. */
export const bannerClass: SoftStr =
  hook("banner");

/** Direct links bypass the strip, including links built for a pane fallback. */
export const directAttr: SoftStr = `data-${cssPrefix}-direct`;
/** Distinguishes host-rendered shells from legacy site frames. */
export const nativePaneAttr: SoftStr = `data-${cssPrefix}-native-pane`;
export const paneRouteAttr: SoftStr = `data-${cssPrefix}-pane-route`;
export const paneHostnameClass: SoftStr = hook(
  "pane-hostname",
);
export const paneFallbackClass: SoftStr = hook(
  "pane-fallback",
);
export const paneCalloutClass: SoftStr = hook(
  "pane-callout",
);
export const paneTitleClass: SoftStr =
  hook("pane-title");
export const paneActionsClass: SoftStr = hook(
  "pane-actions",
);
export const paneSwitchClass: SoftStr = hook(
  "pane-switch",
);
export const paneDrawerAttr: SoftStr = `data-${cssPrefix}-pane-drawer`;

export const nativeReaderAttr: SoftStr = `data-${cssPrefix}-native-reader`;
export const legacyPaneChildAttr: SoftStr = `data-${cssPrefix}-legacy-site`;
