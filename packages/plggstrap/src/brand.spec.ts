import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { isOk, isErr } from "plgg";
import {
  plggstrapTheme,
  plggstrapThemeWithPalette,
} from "plggstrap/brand";
import { defaultPalette } from "plggstrap/styleEntry";

/**
 * plggstrap OWNS the branded `Theme` + palette-override API
 * (ticket A3, the empty-shell answer). These assertions
 * pin the substance: the branded default carries the `pm`
 * namespace and the preserved `vp-appearance` key (D16),
 * and the override API validates through the caster —
 * accepting a well-formed palette, rejecting a malformed
 * one as a value-level error (no throw, no `any`).
 */
test("plggstrapTheme is the branded default: pm prefix + vp-appearance key", () => {
  return all([
    check(plggstrapTheme.prefix, toBe("pm")),
    check(
      plggstrapTheme.storageKey,
      toBe("vp-appearance"),
    ),
  ]);
});

test("plggstrapThemeWithPalette validates a well-formed palette and layers it on the brand", () => {
  const result = plggstrapThemeWithPalette(
    defaultPalette,
  );
  return all([
    check(isOk(result), toBe(true)),
    // the non-palette fields stay the branded defaults
    check(
      isOk(result) ? result.content.prefix : "",
      toBe("pm"),
    ),
  ]);
});

test("plggstrapThemeWithPalette rejects a malformed palette as an InvalidError (no throw)", () => {
  const result = plggstrapThemeWithPalette({
    light: {},
    dark: {},
  });
  return check(isErr(result), toBe(true));
});
