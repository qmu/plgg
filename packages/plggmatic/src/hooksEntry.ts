/**
 * The `plggmatic/hooks` subpath: the class names of the
 * controls, forms, feedback and the property list, with
 * nothing else.
 *
 * It exists for a package that draws its own markup and
 * wants the kit to style it (plgg-ir-diagram's property
 * panel, 2026-11-26; its diagram sheet and toolbar,
 * 2026-12-09). The package root gathers every
 * module of the framework into one file, and a bundler
 * that inlines dependencies whole would carry all of it
 * into a page that asked for a class name. This entry
 * reaches only the hook names.
 *
 * Everything here is also on the root; nothing is defined
 * here. An explicit named barrel (house style).
 */
export {
  btnClass,
  btnPrimaryClass,
  btnOutlineClass,
  btnLinkClass,
  btnCornerClass,
  actionsClass,
  actionsEndClass,
  formClass,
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
  fieldClass,
  fieldLabelClass,
  fieldRequiredClass,
  fieldErrorClass,
  alertClass,
  alertToneClass,
  alertTitleClass,
  alertBodyClass,
  alertNoticeClass,
  alertPanelClass,
  inputClass,
  propsClass,
  propClass,
  propLabelClass,
  propControlClass,
  switchClass,
  switchTrackClass,
  switchThumbClass,
  switchLabelClass,
  rowsClass,
  rowsRowClass,
  codeInputClass,
  iconButtonClass,
  iconButtonRoundClass,
  splitterClass,
  statusClass,
  toolClass,
  toolGroupClass,
  toolIconClass,
  toolbarClass,
} from "plggmatic/Meta/model/classHooks";
