import {
  test,
  check,
  all,
  toBe,
  toContain,
} from "plgg-test";
import { defaultTheme } from "plggstrap/Style";
import {
  docChromeCss,
  docChromeInitScript,
} from "plggstrap/Shell/usecase/docChrome";
import { kitCss } from "plggstrap/Shell/usecase/kit";

const css = docChromeCss(defaultTheme);
const script = docChromeInitScript(defaultTheme);

test("the document chrome's look ships with the kit", () =>
  check(
    kitCss(defaultTheme).includes(css),
    toBe(true),
  ));

test("the chrome's sheet is escape-safe", () =>
  all([
    check(/[<>&]/.test(css), toBe(false)),
    check(
      css,
      toContain(".pm-doc-chrome .pm-doc-trail"),
    ),
  ]));

test("the chrome's script is one self-contained statement", () =>
  all([
    check(
      script.includes("</script"),
      toBe(false),
    ),
    check(script.startsWith("("), toBe(true)),
    check(script, toContain('"p":"pm"')),
  ]));

test("a column parked in a hidden part of the strip is no crumb", () =>
  check(script, toContain('closest("[hidden]")')));
