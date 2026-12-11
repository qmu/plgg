import {
  test,
  check,
  toBe,
  all,
} from "plgg-test";
import { defaultTheme } from "plggmatic/Style/model/theme";
import { interactionCss } from "plggmatic/Style/usecase/interactionCss";
import { kitCss } from "plggmatic/Shell/usecase/kit";
import {
  docChromeInitScript,
  docChromeCss,
} from "plggmatic/Shell/usecase/docChrome";

const css = interactionCss(defaultTheme);

test("a press sinks every control, and stops under reduced motion", () =>
  all([
    check(
      css.includes(".pm-doc-actions summary"),
      toBe(true),
    ),
    check(
      css.includes(":active{scale:.94"),
      toBe(true),
    ),
    check(
      /prefers-reduced-motion:reduce\)\{[^@]*:active\{scale:none\}/.test(
        css,
      ),
      toBe(true),
    ),
  ]));

test("a menu surface arrives on a named curve, upward when it opens up", () =>
  all([
    check(
      css.includes(
        "animation:pm-land var(--pm-motion-swap",
      ),
      toBe(true),
    ),
    check(
      css.includes('[data-opens="up"] :is('),
      toBe(true),
    ),
  ]));

test("the kit carries the interactions", () =>
  check(
    kitCss(defaultTheme).includes(
      "@keyframes pm-land{",
    ),
    toBe(true),
  ));

test("the close icon beside the three dots is the standard, and can be turned off", () =>
  all([
    check(
      docChromeInitScript(defaultTheme).includes(
        '"closeButton":true',
      ),
      toBe(true),
    ),
    check(
      docChromeInitScript(defaultTheme, {
        closeButton: false,
      }).includes('"closeButton":false'),
      toBe(true),
    ),
    check(
      docChromeCss(defaultTheme).includes(
        ".pm-doc-close{",
      ),
      toBe(true),
    ),
  ]));
