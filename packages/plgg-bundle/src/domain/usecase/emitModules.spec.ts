import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { emitModules } from "plgg-bundle/domain/usecase/emitModules";

const fixture = (
  files: Readonly<Record<string, string>>,
): string => {
  const root = mkdtempSync(
    join(tmpdir(), "plgg-bundle-modules-"),
  );
  for (const [rel, text] of Object.entries(
    files,
  )) {
    const path = join(root, "src", rel);
    mkdirSync(join(path, ".."), {
      recursive: true,
    });
    writeFileSync(path, text);
  }
  return root;
};

test("emitModules writes one ES module per reachable file with relative .js imports", () => {
  const root = fixture({
    "index.ts":
      'export { button } from "pkg/Component/button";\nexport { type Tone } from "pkg/Meta/tone";\n',
    "Component/button.ts":
      'import { el } from "plgg-view";\nimport { tone, type Tone } from "../Meta/tone";\nexport const button = (t: Tone) => el(tone(t));\n',
    "Meta/tone.ts":
      'export type Tone = "a";\nexport const tone = (t: Tone): string => t;\n',
    "Unused/heavy.ts":
      "export const heavy = 1;\n",
  });
  try {
    const files = emitModules({
      entryFiles: [join(root, "src", "index.ts")],
      srcRoot: join(root, "src"),
      aliasPrefix: "pkg",
      external: (s) => s.startsWith("plgg"),
    });
    const code = (rel: string): string =>
      files.find((f) => f.rel === rel)?.code ??
      "";
    return all([
      check(
        files.map((f) => f.rel).join(","),
        toBe(
          "Component/button.js,Meta/tone.js,index.js",
        ),
      ),
      check(
        code("index.js").includes(
          'from "./Component/button.js"',
        ),
        toBe(true),
      ),
      check(
        code("index.js").includes("Meta/tone"),
        toBe(false),
      ),
      check(
        code("Component/button.js").includes(
          'from "../Meta/tone.js"',
        ),
        toBe(true),
      ),
      check(
        code("Component/button.js").includes(
          'from "plgg-view"',
        ),
        toBe(true),
      ),
    ]);
  } finally {
    rmSync(root, {
      recursive: true,
      force: true,
    });
  }
});

test("emitModules throws on an unresolvable in-package import", () => {
  const root = fixture({
    "index.ts":
      'export { x } from "pkg/Missing/x";\n',
  });
  try {
    const threw = (() => {
      try {
        emitModules({
          entryFiles: [
            join(root, "src", "index.ts"),
          ],
          srcRoot: join(root, "src"),
          aliasPrefix: "pkg",
          external: () => false,
        });
        return false;
      } catch {
        return true;
      }
    })();
    return check(threw, toBe(true));
  } finally {
    rmSync(root, {
      recursive: true,
      force: true,
    });
  }
});
