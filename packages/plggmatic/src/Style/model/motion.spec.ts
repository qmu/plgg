import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import {
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { join } from "node:path";
import {
  motions,
  motionDefaults,
  motionVar,
} from "plggmatic/Style/model/motion";
import { monochrome } from "plggmatic/Appearance/model/appearance";

test("each motion token reads its variable and falls back to the brisk default", () =>
  all([
    check(
      motionVar()("quick"),
      toBe("var(--pm-motion-quick,.1s)"),
    ),
    check(
      motions.every(
        (m) =>
          motionDefaults[m] === monochrome[m],
      ),
      toBe(true),
    ),
  ]));

const sources = (
  dir: string,
): ReadonlyArray<string> =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory()
      ? sources(path)
      : name.endsWith(".ts") &&
          !name.endsWith(".spec.ts")
        ? [path]
        : [];
  });

test("no part hard-codes a transition time: every transition reads a motion token", () =>
  check(
    sources(join(import.meta.dirname, "../.."))
      .filter((path) =>
        /transition:[^;}`]*\d?\.\d+m?s/.test(
          readFileSync(path, "utf8").replace(
            /visibility 0s/g,
            "",
          ),
        ),
      )
      .join(", "),
    toBe(""),
  ));
