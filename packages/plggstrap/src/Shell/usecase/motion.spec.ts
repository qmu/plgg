import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { defaultTheme } from "plggstrap/Style/model/theme";
import {
  monochrome,
  soft,
} from "plggstrap/Appearance/model/appearance";
import { kitCss } from "plggstrap/Shell/usecase/kit";
import { docChromeCss } from "plggstrap/Shell/usecase/docChrome";
import { sidebarNavCss } from "plggstrap/Component/usecase/sidebarNav";
import { languageMenuCss } from "plggstrap/Component/usecase/languageMenu";
import { connectorMenuCss } from "plggstrap/Component/usecase/connectorMenu";
import { themeToggleCss } from "plggstrap/Component/usecase/themeToggle";
import { heroCss } from "plggstrap/Component/usecase/hero";
import {
  fadeOf,
  motionDefaults,
} from "plggstrap/Style/model/motion";

/** The transition and animation values in a sheet. */
const motions = (
  css: string,
): ReadonlyArray<string> =>
  [
    ...css.matchAll(
      /(?:transition|animation):([^;}]*)/g,
    ),
  ].map((m) => m[1] ?? "");

/**
 * A motion on the browser's bare curves. Loops
 * (`infinite`: a spinner, a pulse) keep their own timing.
 */
const bare = (value: string): boolean =>
  !/infinite/.test(value) &&
  /(^|[\s,])(ease|ease-in|ease-out|ease-in-out|linear)(?=$|[\s,])/.test(
    value,
  );

test("no transition in the system moves on the browser's bare curves", () =>
  all(
    [
      kitCss(defaultTheme, monochrome),
      kitCss(defaultTheme, soft),
      docChromeCss(defaultTheme),
      sidebarNavCss(defaultTheme),
      languageMenuCss,
      connectorMenuCss,
      themeToggleCss,
      heroCss,
    ].map((css) =>
      check(
        motions(css).filter(bare).join(" | "),
        toBe(""),
      ),
    ),
  ));

test("monochrome and soft each set the fade and exit curves", () =>
  all(
    [monochrome, soft].map((a) =>
      check(
        [a.fade, a.exit].every((c) =>
          c.startsWith("cubic-bezier("),
        ),
        toBe(true),
      ),
    ),
  ));

test("the appearance publishes its fade and exit curves", () =>
  check(
    [
      `--pm-motion-fade:${soft.fade}`,
      `--pm-motion-exit:${soft.exit}`,
    ].every((x) =>
      kitCss(defaultTheme, soft).includes(x),
    ),
    toBe(true),
  ));

test("a fade names the quick duration and the fade curve", () =>
  check(
    fadeOf()("color"),
    toBe(
      `color var(--pm-motion-quick,${motionDefaults.quick}) var(--pm-motion-fade,${motionDefaults.fade})`,
    ),
  ));
