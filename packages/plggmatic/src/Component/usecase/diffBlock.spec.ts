import {
  test,
  check,
  all,
  toContain,
} from "plgg-test";
import { renderToString } from "plgg-view";
import { diffBlock } from "plggmatic/Component/usecase/display";
import { kitCss } from "plggmatic/Shell/usecase/kit";
import { defaultTheme } from "plggmatic/Style";

test("a diff tints added, removed and hunk lines", () => {
  const html = renderToString(
    diffBlock("@@ -1 +1 @@\n-old\n+new\n same"),
  );
  return all([
    check(
      html,
      toContain(
        '<span class="pm-code-line pm-code-hunk">@@ -1 +1 @@</span>',
      ),
    ),
    check(
      html,
      toContain(
        '<span class="pm-code-line pm-code-del">-old</span>',
      ),
    ),
    check(
      html,
      toContain(
        '<span class="pm-code-line pm-code-add">+new</span>',
      ),
    ),
    check(
      html,
      toContain(
        '<span class="pm-code-line"> same</span>',
      ),
    ),
  ]);
});

test("the kit carries the standard gaps a product used to fill", () => {
  const css = kitCss(defaultTheme);
  return all([
    check(css, toContain("body{margin:0}")),
    check(
      css,
      toContain(
        "[hidden]{display:none!important}",
      ),
    ),
    check(
      css,
      toContain(":root{color-scheme:light;"),
    ),
    check(
      css,
      toContain("html.dark{color-scheme:dark;"),
    ),
    check(
      css,
      toContain(".pm-dialog::backdrop{"),
    ),
    check(css, toContain("dialog.pm-dialog{")),
    check(
      css,
      toContain(
        ".pm-fieldset{min-inline-size:0}",
      ),
    ),
    check(
      css,
      toContain(
        ".pm-props-wrap .pm-prop-label{overflow:visible;white-space:normal}",
      ),
    ),
    check(
      css,
      toContain(".pm-code-line{display:block;"),
    ),
    check(css, toContain(".pm-code-add{")),
  ]);
});
