import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import {
  button,
  declare,
  schedule,
  frameworkName,
  themeToggle,
  themeToggleClass,
  themeToggleCss,
  staticThemeToggle,
  fieldError,
  errorId,
  formActions,
  alertNoticeClass,
  alertPanelClass,
  fieldRequiredClass,
} from "plggmatic/index";
import { none } from "plgg";
import { renderToString } from "plgg-view";
import { actionsEndClass } from "plggmatic/hooksEntry";
import {
  schemeCss,
  bg,
  colorVar,
  metricVar,
  syntaxKinds,
} from "plggmatic/styleEntry";

test("static form parts and stable hooks are reachable from published entry points", () =>
  all([
    check(errorId("email"), toBe("email-error")),
    check(
      renderToString(formActions([])),
      toBe(
        '<div class="pm-actions pm-actions-end"></div>',
      ),
    ),
    check(
      fieldError("email", none()).length,
      toBe(1),
    ),
    check(
      alertNoticeClass,
      toBe("pm-alert-notice"),
    ),
    check(
      alertPanelClass,
      toBe("pm-alert-panel"),
    ),
    check(
      fieldRequiredClass,
      toBe("pm-field-required"),
    ),
    check(
      actionsEndClass,
      toBe("pm-actions-end"),
    ),
  ]));

/**
 * plggmatic owns its UI engine (absorbed back from the
 * retired `plgg-ui` package). These assertions guard the
 * historical surface across that move: the runtime
 * surface and the `themeToggle*` family are reachable
 * from `plggmatic`, and the theme surface from
 * `plggmatic/style`. A broken export path (renamed engine
 * symbol, dropped subpath) fails here rather than in a
 * downstream consumer.
 */
test("plggmatic exports the engine runtime surface", () => {
  return all([
    check(button !== undefined, toBe(true)),
    check(declare !== undefined, toBe(true)),
    check(schedule !== undefined, toBe(true)),
    check(frameworkName, toBe("plggmatic")),
  ]);
});

test("plggmatic keeps the themeToggle* family on its root surface", () => {
  return all([
    check(themeToggle !== undefined, toBe(true)),
    check(
      themeToggleClass !== undefined,
      toBe(true),
    ),
    check(
      themeToggleCss !== undefined,
      toBe(true),
    ),
    check(
      staticThemeToggle !== undefined,
      toBe(true),
    ),
  ]);
});

test("plggmatic/style exports the engine theme surface", () => {
  return all([
    check(schemeCss !== undefined, toBe(true)),
    check(bg !== undefined, toBe(true)),
    check(colorVar !== undefined, toBe(true)),
    check(metricVar !== undefined, toBe(true)),
    check(syntaxKinds !== undefined, toBe(true)),
  ]);
});
