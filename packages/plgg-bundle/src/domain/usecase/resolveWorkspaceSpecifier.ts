import { join } from "plgg-bundle/vendors/nodePath";
import {
  resolveSpecifier,
  isRelative,
  pickExisting,
} from "plgg-bundle/domain/usecase/resolveSpecifier";
import { type WorkspacePackage } from "plgg-bundle/domain/usecase/discoverWorkspace";

/**
 * App-mode resolver: resolve an import specifier to an
 * absolute inlineable file. Source packages
 * (`packages/plgg`, local `file:` siblings) resolve to
 * `src`; published packages installed in `node_modules`
 * resolve to their built ESM `dist` export. This is the
 * mirror of the library externalization — the leaf app is
 * where bundling deps is correct.
 *
 * Order:
 * 1. relative (`./x`) → resolve against the importer,
 * 2. a workspace package's PUBLIC export subpath
 *    (`plgg-view/style`) → reverse its declared
 *    `exports` dist path to the entry source (honours the
 *    `styleEntry` rename),
 * 3. a workspace package's INTERNAL self-alias path
 *    (`plgg-view/Html/x`, and `plgg` → its `src/index`)
 *    → `src/<path>`.
 *
 * Returns `undefined` when the specifier is neither
 * relative nor a known workspace package (the caller
 * treats that as external or a hard error).
 */
export const resolveWorkspaceSpecifier = (args: {
  specifier: string;
  fromFile: string;
  packages: ReadonlyArray<WorkspacePackage>;
}): string | undefined => {
  if (isRelative(args.specifier)) {
    return resolveSpecifier({
      specifier: args.specifier,
      fromFile: args.fromFile,
      aliasPrefix: NO_ALIAS,
      aliasSrcRoot: "",
    });
  }
  const pkg = matchPackage(
    args.packages,
    args.specifier,
  );
  return pkg === undefined
    ? undefined
    : resolveInPackage(pkg, args.specifier);
};

/**
 * A sentinel alias prefix no specifier equals, so the
 * shared `resolveSpecifier` handles only the relative
 * branch when reused for relative imports.
 */
const NO_ALIAS = "\0";

/**
 * The workspace package whose name is the specifier or a
 * leading `name/` segment. The package list is sorted
 * longest-name-first, so the first match is the most
 * specific (`plgg-view` before `plgg`).
 */
const matchPackage = (
  packages: ReadonlyArray<WorkspacePackage>,
  specifier: string,
): WorkspacePackage | undefined =>
  packages.find(
    (p) =>
      specifier === p.name ||
      specifier.startsWith(`${p.name}/`),
  );

/**
 * Resolve a specifier already known to belong to `pkg`:
 * a declared export subpath through the package kind,
 * else a source package's internal self-alias path.
 */
const resolveInPackage = (
  pkg: WorkspacePackage,
  specifier: string,
): string | undefined => {
  const subpath =
    specifier === pkg.name
      ? "."
      : `./${specifier.slice(
          pkg.name.length + 1,
        )}`;
  const dist = lookupExport(pkg.exports, subpath);
  return pkg.kind === "source"
    ? resolveInSourcePackage(pkg, specifier, dist)
    : resolveInDistPackage(pkg, dist);
};

/**
 * Source packages keep the previous monorepo behavior:
 * public exports reverse their emitted dist stem back to
 * source; non-export self-alias paths resolve under `src`.
 */
const resolveInSourcePackage = (
  pkg: WorkspacePackage & { kind: "source" },
  specifier: string,
  dist: string | undefined,
): string | undefined =>
  dist === undefined
    ? resolveSpecifier({
        specifier,
        fromFile: pkg.dir,
        aliasPrefix: pkg.name,
        aliasSrcRoot: pkg.srcDir,
      })
    : pickExisting(
        join(pkg.srcDir, srcStem(dist)),
      );

/**
 * Dist-only packages can safely resolve only declared
 * public exports. Internal self-alias paths are not
 * available in a consumer install.
 */
const resolveInDistPackage = (
  pkg: WorkspacePackage & { kind: "dist" },
  dist: string | undefined,
): string | undefined =>
  dist === undefined
    ? undefined
    : pickExisting(join(pkg.dir, dist));

/**
 * The dist file a public subpath maps to: an exact key,
 * else a subpath pattern (`"./component/*"` →
 * `"./dist/Component/*.js"`) with its one `*` replaced by
 * the matched part, as Node resolves `exports`. The
 * longest matching pattern prefix wins.
 */
export const lookupExport = (
  exports: ReadonlyMap<string, string>,
  subpath: string,
): string | undefined => {
  const exact = exports.get(subpath);
  if (exact !== undefined) {
    return exact;
  }
  const matches = [...exports.entries()].flatMap(
    ([key, target]) => {
      const star = key.indexOf("*");
      if (star < 0) {
        return [];
      }
      const head = key.slice(0, star);
      const tail = key.slice(star + 1);
      return subpath.startsWith(head) &&
        subpath.endsWith(tail) &&
        subpath.length >=
          head.length + tail.length
        ? [
            {
              head,
              target: target
                .split("*")
                .join(
                  subpath.slice(
                    head.length,
                    subpath.length - tail.length,
                  ),
                ),
            },
          ]
        : [];
    },
  );
  return matches.sort(
    (a, b) => b.head.length - a.head.length,
  )[0]?.target;
};

/**
 * The source path implied by an export's dist default,
 * relative to `src/`: the part after `dist/` with the
 * `.es.js`/`.cjs.js`/`.js` suffix removed —
 * `"./dist/styleEntry.es.js"` → `"styleEntry"`,
 * `"./dist/Component/usecase/button.js"` →
 * `"Component/usecase/button"`. A library emitted as one
 * module per file keeps its source layout under `dist/`,
 * so nested paths reverse exactly.
 */
const srcStem = (distDefault: string): string =>
  distDefault
    .replace(/^\.\//, "")
    .replace(/^dist\//, "")
    .replace(/\.(es|cjs)\.js$/, "")
    .replace(/\.js$/, "");
