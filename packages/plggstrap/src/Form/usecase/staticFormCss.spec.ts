import {
  test,
  check,
  all,
  toContain,
  toBe,
} from "plgg-test";
import { systemCss } from "plggstrap/System/usecase/systemCss";
import { appearanceCss } from "plggstrap/Appearance/usecase/appearanceCss";
import { monochrome } from "plggstrap/Appearance/model/appearance";
import { defaultTheme } from "plggstrap/Style/model/theme";

const structure = systemCss(defaultTheme);
const appearance =
  appearanceCss(defaultTheme)(monochrome);

test("static form structure keeps hidden feedback hidden and actions end-aligned", () =>
  all([
    ...[
      ".pm-actions-end{justify-content:flex-end}",
      ".pm-alert[hidden]{display:none}",
      ".pm-field-error[hidden]",
      ".pm-field .pm-input{box-sizing:border-box;width:100%;min-width:0}",
    ].map((part) =>
      check(structure, toContain(part)),
    ),
    check(
      structure.includes("var(--pm-danger"),
      toBe(false),
    ),
  ]));

test("notice and panel titles start at the alert padding inside document prose", () =>
  all([
    check(
      structure,
      toContain(
        ".pm-alert .pm-alert-title{margin:0}",
      ),
    ),
    check(
      appearance,
      toContain(
        ".pm-alert .pm-alert-title{padding:0;border:0;",
      ),
    ),
    check(
      appearance,
      toContain(
        ".pm-alert-notice,.pm-alert-panel{padding:.75rem 1rem}",
      ),
    ),
  ]));

test("native invalid, required, notice, panel, warning and outline states use theme tokens", () =>
  all([
    ...[
      '.pm-input[aria-invalid="true"]{border-color:var(--pm-danger-border)}',
      ".pm-field-required{color:var(--pm-danger-border)}",
      ".pm-field-error,.pm-error{color:var(--pm-danger-text)",
      ".pm-alert-warning{background:var(--pm-warning-surface);color:var(--pm-warning-text);border-color:var(--pm-warning-border)}",
      ".pm-alert-notice{",
      ".pm-alert-panel{",
      "background:var(--pm-primary-surface)",
      ".pm-btn-outline:hover:not(:disabled)",
      ".pm-btn:disabled",
    ].map((part) =>
      check(appearance, toContain(part)),
    ),
    check(
      appearance.includes("--qmu-"),
      toBe(false),
    ),
  ]));
