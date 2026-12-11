import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { kitCss } from "plggstrap/Shell/usecase/kit";
import { kitParts } from "plggstrap/Meta/model/parts";
import { plggstrapTheme } from "plggstrap/brand";

const full = kitCss(plggstrapTheme);

test("a kit built for some parts keeps theirs and the shell, and drops the rest", () => {
  const some = kitCss(plggstrapTheme, undefined, [
    "button",
    "dialog",
  ]);
  return all([
    check(some.includes(".pm-btn{"), toBe(true)),
    check(
      some.includes(".pm-dialog{"),
      toBe(true),
    ),
    check(
      some.includes(".pm-shell{"),
      toBe(true),
    ),
    check(
      some.includes(".pm-badge{"),
      toBe(false),
    ),
    check(
      some.includes(".pm-switch{"),
      toBe(false),
    ),
    check(some.includes(".pm-hero"), toBe(false)),
    check(some.length < full.length, toBe(true)),
  ]);
});

test("every kit part owns some rules", () =>
  check(
    kitParts
      .filter(
        (part) =>
          kitCss(
            plggstrapTheme,
            undefined,
            kitParts.filter((p) => p !== part),
          ).length === full.length,
      )
      .join(","),
    toBe(""),
  ));
