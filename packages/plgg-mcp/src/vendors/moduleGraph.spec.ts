import {
  test,
  check,
  all,
  toEqual,
} from "plgg-test";
import {
  readFileSync,
  readdirSync,
} from "node:fs";
import { join } from "node:path";

/**
 * The re-extraction pin (ticket 20260716000445): a
 * protocol substrate that reaches a SQLite store is
 * not a substrate. This spec is the module-graph
 * restatement of the original bun gate (bun is not
 * installed on this host): nothing content-shaped —
 * `node:sqlite`, `plgg-sql`, `plgg-cms`,
 * `plgg-content` — may appear anywhere in this
 * package's source, and its runtime dependency set is
 * exactly `plgg`. The first convenience re-export
 * that drags the store back in turns this red.
 */
const FORBIDDEN: ReadonlyArray<string> = [
  "node:sqlite",
  "plgg-sql",
  "plgg-cms",
  "plgg-content",
];

const sourceFiles = (
  dir: string,
): ReadonlyArray<string> =>
  readdirSync(dir, {
    withFileTypes: true,
  }).flatMap((entry) =>
    entry.isDirectory()
      ? sourceFiles(join(dir, entry.name))
      : entry.name.endsWith(".ts") &&
          !entry.name.endsWith(".spec.ts")
        ? [join(dir, entry.name)]
        : [],
  );

// plgg-test runs from the package root, so paths
// resolve against it.
const srcRoot = join(process.cwd(), "src");

test("no content-store module is reachable from plgg-mcp source", () =>
  all(
    sourceFiles(srcRoot).map((file) =>
      pipeCheck(file, readFileSync(file, "utf8")),
    ),
  ));

/**
 * One file's forbidden-specifier check, named so a
 * failure points at the offending file.
 */
const pipeCheck = (
  file: string,
  content: string,
) =>
  check(
    FORBIDDEN.filter((specifier) =>
      content.includes(specifier),
    ).map((specifier) => `${file}: ${specifier}`),
    toEqual([]),
  );

test("the runtime dependency set is exactly plgg", () => {
  const manifest: unknown = JSON.parse(
    readFileSync(
      join(process.cwd(), "package.json"),
      "utf8",
    ),
  );
  return check(
    manifest !== null &&
      typeof manifest === "object" &&
      "dependencies" in manifest
      ? Object.keys(Object(manifest.dependencies))
      : [],
    toEqual(["plgg"]),
  );
});

const sources = new Map(
  sourceFiles(srcRoot).map((path) => [
    path,
    readFileSync(path, "utf8"),
  ]),
);

const portableGraphViolations = (
  entry: string,
): ReadonlyArray<string> => {
  const visited = new Set<string>();
  const visit = (
    path: string,
  ): ReadonlyArray<string> => {
    if (visited.has(path)) return [];
    visited.add(path);
    const source = sources.get(path);
    if (source === undefined)
      return [`Missing module: ${path}`];
    return Array.from(
      source.matchAll(
        /["'](node:|plgg-mcp\/)([^"']+)["']/g,
      ),
    ).flatMap(([, prefix, target]) => {
      if (prefix === "node:")
        return [`${path}: node:${target}`];
      if (target === undefined) return [];
      const module = join(srcRoot, target);
      return visit(
        sources.has(`${module}.ts`)
          ? `${module}.ts`
          : join(module, "index.ts"),
      );
    });
  };
  return visit(join(srcRoot, entry));
};

test("the root and web source graphs are portable", () =>
  all([
    check(
      portableGraphViolations("index.ts"),
      toEqual([]),
    ),
    check(
      portableGraphViolations(
        "entrypoints/web.ts",
      ),
      toEqual([]),
    ),
  ]));
