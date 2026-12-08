import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import {
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { join, relative } from "node:path";

// plggmatic ships one ES module per source file, and the
// in-house bundler keeps every file an import reaches. So
// what a consumer pays for an import is exactly the files
// that import leads to. Two rules keep that small, and
// this spec holds them:
//
// 1. Inside the package, a module imports the file that
//    defines a name, never a barrel (an area's index.ts or
//    a published entry). A barrel import reaches the whole
//    area.
// 2. Areas form layers: a value import may only go to an
//    area listed below. Type-only imports are erased at
//    build and are not limited.

const below: Readonly<
  Record<string, ReadonlyArray<string>>
> = {
  Meta: [],
  Style: ["Meta"],
  Layout: ["Meta", "Style"],
  Component: ["Meta", "Style", "Layout"],
  Navigate: ["Meta", "Style", "Layout"],
  Joining: ["Meta", "Navigate"],
  Form: ["Meta", "Style", "Component"],
  Appearance: ["Meta", "Style", "Component"],
  System: [
    "Meta",
    "Style",
    "Component",
    "Navigate",
    "Appearance",
  ],
  Shell: [
    "Meta",
    "Style",
    "Layout",
    "Component",
    "Navigate",
    "Appearance",
    "System",
  ],
  Declare: ["Meta"],
  Schedule: ["Meta", "Declare"],
  Flow: ["Meta", "Declare", "Schedule"],
  Render: [
    "Meta",
    "Style",
    "Layout",
    "Component",
    "Navigate",
    "Declare",
    "Schedule",
  ],
  Catalog: [
    "Meta",
    "Declare",
    "Schedule",
    "Flow",
  ],
};

const srcDir = import.meta.dirname;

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

// Area modules: under an area directory, not its barrel.
const modules = sources(srcDir).flatMap(
  (path) => {
    const rel = relative(srcDir, path)
      .split("\\")
      .join("/");
    const area = rel.split("/")[0] ?? "";
    return rel.includes("/") &&
      !rel.endsWith("/index.ts")
      ? [
          {
            rel,
            area,
            text: readFileSync(path, "utf8"),
          },
        ]
      : [];
  },
);

type Edge = Readonly<{
  rel: string;
  area: string;
  target: string;
  spec: string;
  value: boolean;
}>;

const IMPORT =
  /(?:import|export)\s+(type\s+)?\{([^}]*)\}\s*from\s*"plggmatic\/([^"]+)"/g;

const edges: ReadonlyArray<Edge> =
  modules.flatMap(({ rel, area, text }) =>
    [...text.matchAll(IMPORT)].map((m) => {
      const names = (m[2] ?? "")
        .replace(/\/\/[^\n]*/g, "")
        .split(",")
        .map((n) => n.trim())
        .filter((n) => n.length > 0);
      return {
        rel,
        area,
        spec: m[3] ?? "",
        target: (m[3] ?? "").split("/")[0] ?? "",
        value:
          m[1] === undefined &&
          names.some(
            (n) => !n.startsWith("type "),
          ),
      };
    }),
  );

// A published entry (`index`, `*Entry`) or a directory
// (its index.ts).
const isBarrel = (spec: string): boolean =>
  spec === "index" ||
  spec.endsWith("Entry") ||
  statSafe(join(srcDir, spec));

const statSafe = (path: string): boolean => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

test("every area is placed in a layer", () =>
  check(
    [...new Set(modules.map((m) => m.area))]
      .filter((a) => below[a] === undefined)
      .join(","),
    toBe(""),
  ));

test("modules import the defining file, never a barrel", () =>
  check(
    edges
      .filter((e) => isBarrel(e.spec))
      .map((e) => `${e.rel} -> ${e.spec}`)
      .join("\n"),
    toBe(""),
  ));

test("value imports only go to a lower layer", () =>
  all([
    check(
      edges
        .filter(
          (e) =>
            e.value &&
            e.target !== e.area &&
            !(below[e.area] ?? []).includes(
              e.target,
            ),
        )
        .map((e) => `${e.rel} -> ${e.spec}`)
        .join("\n"),
      toBe(""),
    ),
    check(edges.length > 100, toBe(true)),
  ]));
