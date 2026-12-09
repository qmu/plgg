import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { defaultTheme } from "plggmatic/Style/model/theme";
import {
  monochrome,
  soft,
} from "plggmatic/Appearance/model/appearance";
import { kitCss } from "plggmatic/Shell/usecase/kit";
import { docChromeCss } from "plggmatic/Shell/usecase/docChrome";
import { sidebarNavCss } from "plggmatic/Component/usecase/sidebarNav";
import { languageMenuCss } from "plggmatic/Component/usecase/languageMenu";
import { connectorMenuCss } from "plggmatic/Component/usecase/connectorMenu";
import { themeToggleCss } from "plggmatic/Component/usecase/themeToggle";
import { heroCss } from "plggmatic/Component/usecase/hero";
import {
  motionVar,
  fadeOf,
} from "plggmatic/Style/model/motion";

/** The transition and animation values in a sheet. */
const motions = (
  css: string,
): ReadonlyArray<string> =>
  [
    ...css.matchAll(
      /(?:transition|animation):([^;}]*)/g,
    ),
  ].map((m) => m[1] ?? "");

/** A motion on the browser's bare curves. */
const bare = (value: string): boolean =>
  /(^|[\s,])(ease|ease-in|ease-out|ease-in-out)(?=$|[\s,])/.test(
    value,
  ) ||
  (/linear/.test(value) && !/spin/.test(value));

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

test("a fade names the quick duration and the fade curve", () =>
  check(
    fadeOf(motionVar(defaultTheme))("color"),
    toBe(
      `color var(--pm-motion-quick,${monochrome.quick}) var(--pm-motion-fade,${monochrome.fade})`,
    ),
  ));
