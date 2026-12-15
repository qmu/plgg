import { Script, runInNewContext } from "node:vm";
import {
  all,
  check,
  test,
  toBe,
  toContain,
} from "plgg-test";
import { nativeNavigationScript } from "plggstrap/Navigate/usecase/nativeNavigationScript";
import { injectNavigationScript } from "plggstrap/Navigate/usecase/navigationScript";
import { leavingAttr } from "plggstrap/Meta/model/classHooks";

test("the native reader is a closed inline statement without a parent iframe path", () => {
  const source = nativeNavigationScript("/en/");
  const parsed = new Script(source);
  const value: unknown = runInNewContext(source, {
    document: { querySelector: () => null },
    location: { origin: "https://example.test" },
    fetch,
    URL,
  });
  return all([
    check(parsed instanceof Script, toBe(true)),
    check(value, toBe(undefined)),
    check(
      source.includes("</script"),
      toBe(false),
    ),
    check(
      source.includes("frameCol("),
      toBe(false),
    ),
    check(
      source.includes("createElement('iframe')"),
      toBe(false),
    ),
    check(
      injectNavigationScript(
        "<body></body>",
        "/en/",
      ),
      toContain(source),
    ),
  ]);
});

test("a closed column is marked leaving and goes once its fold has run", () => {
  const source = nativeNavigationScript("/en/");
  return all([
    check(
      source.includes(
        JSON.stringify(leavingAttr),
      ),
      toBe(true),
    ),
    check(
      source.includes("getAnimations()"),
      toBe(true),
    ),
  ]);
});
