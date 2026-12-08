import { readFileSync } from "plgg-bundle/vendors/nodeFs";
import {
  dirname,
  relative,
} from "plgg-bundle/vendors/nodePath";
import { type External } from "plgg-bundle/domain/model/BundleConfig";
import { resolveSpecifier } from "plgg-bundle/domain/usecase/resolveSpecifier";
import { isExternal } from "plgg-bundle/domain/usecase/isExternal";
import { transpileToEsm } from "plgg-bundle/vendors/transpiler";

/**
 * One emitted ES module: its path under the output dir
 * (the source path under the source root, `.ts` → `.js`)
 * and its code.
 */
export type ModuleFile = Readonly<{
  rel: string;
  code: string;
}>;

/**
 * Emit a library as one ES module per source file — the
 * `modules` output of a library build. Walks the import
 * graph from every entry, transpiles each reachable file
 * to ESM, and rewrites every in-package specifier (the
 * self-alias or a relative path) to the relative `.js`
 * path of the emitted file. External specifiers stay as
 * written. A consumer's bundler then reaches only the
 * files its own imports lead to, which is the whole point:
 * no tree-shaking is needed for a small import to stay
 * small. Throws on an unresolvable in-package import.
 */
export const emitModules = (args: {
  entryFiles: ReadonlyArray<string>;
  srcRoot: string;
  aliasPrefix: string;
  external: External;
}): ReadonlyArray<ModuleFile> => {
  const out = new Map<string, ModuleFile>();
  const pending = [...args.entryFiles];
  for (
    let file = pending.pop();
    file !== undefined;
    file = pending.pop()
  ) {
    const rel = outPath(args.srcRoot, file);
    if (out.has(rel)) {
      continue;
    }
    const emitted = emitOne(args, file);
    out.set(rel, { rel, code: emitted.code });
    pending.push(...emitted.deps);
  }
  return [...out.values()].sort((a, b) =>
    a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0,
  );
};

/**
 * Transpile one file and rewrite its in-package
 * specifiers, returning the code and the resolved files
 * it depends on.
 */
const emitOne = (
  args: Readonly<{
    srcRoot: string;
    aliasPrefix: string;
    external: External;
  }>,
  file: string,
): Readonly<{
  code: string;
  deps: ReadonlyArray<string>;
}> => {
  const deps: string[] = [];
  const code = transpileToEsm(
    file,
    readSource(file),
  ).replace(
    SPECIFIER,
    (
      match,
      lead: string,
      quote: string,
      spec: string,
    ) => {
      if (isExternal(args.external, spec)) {
        return match;
      }
      const target = resolveSpecifier({
        specifier: spec,
        fromFile: file,
        aliasPrefix: args.aliasPrefix,
        aliasSrcRoot: args.srcRoot,
      });
      if (target === undefined) {
        if (isInPackage(args.aliasPrefix, spec)) {
          throw new Error(
            `ResolveError: cannot resolve "${spec}" from ${file}`,
          );
        }
        return match;
      }
      deps.push(target);
      return `${lead}${quote}${relativeSpecifier(
        args.srcRoot,
        file,
        target,
      )}${quote}`;
    },
  );
  return { code, deps };
};

/**
 * A module specifier in an import or export position:
 * after `from`, after a bare `import`, or inside
 * `import(`. Captures the lead, the quote and the
 * specifier.
 */
const SPECIFIER =
  /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])([^"'\n]+)\2/g;

/**
 * Whether a specifier names this package (its self-alias
 * or a relative path) — one that must resolve.
 */
const isInPackage = (
  aliasPrefix: string,
  spec: string,
): boolean =>
  spec === aliasPrefix ||
  spec.startsWith(`${aliasPrefix}/`) ||
  spec.startsWith("./") ||
  spec.startsWith("../");

/**
 * A source file's output path: its path under the source
 * root, POSIX-style, with `.ts` replaced by `.js`.
 */
const outPath = (
  srcRoot: string,
  file: string,
): string =>
  relative(srcRoot, file)
    .split("\\")
    .join("/")
    .replace(/\.ts$/, ".js");

/**
 * The relative `.js` specifier from one emitted file to
 * another, `./`-prefixed when in the same or a child
 * directory.
 */
const relativeSpecifier = (
  srcRoot: string,
  from: string,
  to: string,
): string => {
  const rel = relative(
    dirname(outPath(srcRoot, from)),
    outPath(srcRoot, to),
  )
    .split("\\")
    .join("/");
  return rel.startsWith(".") ? rel : `./${rel}`;
};

/**
 * Read a source file, re-throwing with context.
 */
const readSource = (file: string): string => {
  try {
    return readFileSync(file, "utf8");
  } catch (cause) {
    throw new Error(
      `IoError: cannot read ${file}: ${
        cause instanceof Error
          ? cause.message
          : String(cause)
      }`,
    );
  }
};
