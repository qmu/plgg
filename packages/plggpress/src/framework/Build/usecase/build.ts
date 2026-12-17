import {
  basename,
  dirname,
  join,
} from "node:path";
import {
  mkdir,
  readFile,
  writeFile,
  rm,
} from "node:fs/promises";
import { existsSync } from "node:fs";
import {
  type SoftStr,
  type Result,
  type PromisedResult,
  type Defect,
  type Option,
  ok,
  err,
  proc,
  mapResult,
  matchOption,
  tryCatch,
} from "plgg";
import {
  conflictingPaneHeader,
  isPaneFilename,
} from "plggpress/Pane/usecase/paneHeaders";
import { type Web } from "plgg-server";
import { writeSharedAssets } from "plggpress/framework/Build/usecase/writeSharedAssets";
import {
  type SsgError,
  generateStatic,
  discoverPaths,
  copyAssets,
  write404,
  writeFailed,
} from "plgg-server/ssg";
import {
  type AppOptions,
  type BuildReport,
} from "plggpress/framework/App/model/AppOptions";

/**
 * The app-supplied pieces a static build needs from its
 * consumer:
 *
 * - `router` — a factory turning the discovered route set
 *   into a plgg-server {@link Web} app (the app's
 *   content→render→layout specifics, assembled via
 *   {@link buildRouter}).
 * - `notFoundHtml` — the already-rendered 404 body written
 *   as `outDir/404.html` (the framework never renders — the
 *   app owns its theme).
 * - `linkCheck` — an OPTIONAL policy run after discovery
 *   and BEFORE anything is written, so a broken link fails
 *   the build as data; `none()` skips it.
 */
export type BuildSpec<E> = Readonly<{
  router: (paths: ReadonlyArray<SoftStr>) => Web;
  /** Additional routes prepared by the app after Markdown discovery. */
  extraPaths?: () => readonly string[];
  generatedAssets?: ReadonlyMap<
    string,
    Uint8Array
  >;
  reservePaneAssets?: boolean;
  notFoundHtml: SoftStr;
  linkCheck: Option<
    (
      paths: ReadonlyArray<SoftStr>,
    ) => PromisedResult<unknown, E>
  >;
  // - `excludePath` — an OPTIONAL page filter applied right
  //   after discovery: a route for which it returns `true`
  //   is neither built nor link-checked (the app's
  //   `srcExclude` for drafts, fixtures, redirect stubs).
  //   `none()` builds every discovered route.
  excludePath: Option<(path: SoftStr) => boolean>;
  // - `keepClasses` — classes whose rules the shared
  //   stylesheet keeps though no built page carries them
  //   (markup the app adds after the build). Absent ⇒
  //   only the classes the pages use are kept.
  keepClasses?: ReadonlyArray<SoftStr>;
}>;

const checkPaneAssets = (
  outDir: SoftStr,
  files: ReadonlyArray<SoftStr>,
): PromisedResult<void, SsgError> => {
  const collision = files.find((file) =>
    isPaneFilename(basename(file)),
  );
  if (collision)
    return Promise.resolve(
      err(
        writeFailed(
          collision,
          "Reserved pane JSON asset",
        ),
      ),
    );
  const path = join(outDir, "_headers");
  return existsSync(path)
    ? readFile(path, "utf8").then(
        (content): Result<void, SsgError> => {
          const conflict =
            conflictingPaneHeader(content);
          return conflict
            ? err(
                writeFailed(
                  path,
                  "Conflicting pane header: " +
                    conflict,
                ),
              )
            : ok(undefined);
        },
        (
          error: unknown,
        ): Result<void, SsgError> =>
          err(writeFailed(path, String(error))),
      )
    : Promise.resolve(ok(undefined));
};

/**
 * Static builds are directory replacements, not incremental
 * patches. Clean the output root after discovery/link-checking
 * succeeds so stale pages from removed routes cannot remain
 * directly servable.
 */
const cleanOutDir = (
  outDir: SoftStr,
): PromisedResult<SoftStr, SsgError> =>
  tryCatch(
    (dir: SoftStr): Promise<SoftStr> =>
      rm(dir, {
        recursive: true,
        force: true,
      }).then((): SoftStr => dir),
    (error: unknown): SsgError =>
      writeFailed(outDir, String(error)),
  )(outDir);

/**
 * Build the static site from a content corpus into
 * `opts.outDir`, as one typed transform pipeline that
 * never throws:
 *
 * 1. {@link discoverPaths} crawls the corpus for route
 *    paths;
 * 1b. the optional `spec.linkCheck` validates the routes
 *    BEFORE anything is written — an `Err` (an app-typed
 *    `E`) fails the build;
 * 2. `opts.outDir` is removed so deleted routes/assets cannot
 *    survive from a previous build;
 * 3. {@link generateStatic} renders every path through the
 *    app's `spec.router` and writes each to
 *    `outDir/<path>/index.html`;
 * 4. {@link copyAssets} mirrors `assetsDir` verbatim;
 * 5. {@link write404} persists `spec.notFoundHtml` as
 *    `outDir/404.html`.
 *
 * The framework owns the orchestration; the app supplies
 * the router factory, the 404 body, and any link-check
 * policy. The error channel folds to
 * `SsgError | Defect | E` at the edge.
 */
/**
 * Generated files that ADD to a same-named file the site
 * ships rather than replace it.
 */
const appendable = new Set([
  "_headers",
  "robots.txt",
]);

/**
 * The site's file with the generated bytes after it,
 * unless the file already carries them.
 */
const appended = async (
  dest: string,
  bytes: Uint8Array,
): Promise<Uint8Array> => {
  const shipped = await readFile(dest);
  return shipped.includes(Buffer.from(bytes))
    ? shipped
    : Buffer.concat([
        shipped,
        Buffer.from("\n"),
        bytes,
      ]);
};

export const build = <E>(
  opts: AppOptions,
  spec: BuildSpec<E>,
): PromisedResult<
  BuildReport,
  SsgError | Defect | E
> =>
  proc(
    discoverPaths(opts.contentDir),
    // srcExclude: drop the routes the app filters out
    // BEFORE they are link-checked or written, so an
    // excluded page is invisible to both.
    (
      paths: ReadonlyArray<SoftStr>,
    ): Result<ReadonlyArray<SoftStr>, never> =>
      ok(
        matchOption(
          (): ReadonlyArray<SoftStr> => paths,
          (
            exclude: (p: SoftStr) => boolean,
          ): ReadonlyArray<SoftStr> =>
            paths.filter(
              (p: SoftStr): boolean =>
                !exclude(p),
            ),
        )(spec.excludePath),
      ),
    (
      paths: ReadonlyArray<SoftStr>,
    ): PromisedResult<
      ReadonlyArray<SoftStr>,
      E
    > =>
      matchOption(
        (): PromisedResult<
          ReadonlyArray<SoftStr>,
          E
        > =>
          Promise.resolve(
            ok([
              ...paths,
              ...(spec.extraPaths?.() ?? []),
            ]),
          ),
        (
          check: (
            paths: ReadonlyArray<SoftStr>,
          ) => PromisedResult<unknown, E>,
        ): PromisedResult<
          ReadonlyArray<SoftStr>,
          E
        > =>
          check(paths).then(
            mapResult(
              (): ReadonlyArray<SoftStr> => [
                ...paths,
                ...(spec.extraPaths?.() ?? []),
              ],
            ),
          ),
      )(spec.linkCheck),
    (
      paths: ReadonlyArray<SoftStr>,
    ): PromisedResult<
      ReadonlyArray<SoftStr>,
      SsgError
    > =>
      cleanOutDir(opts.outDir).then(
        mapResult(
          (): ReadonlyArray<SoftStr> => paths,
        ),
      ),
    (
      paths: ReadonlyArray<SoftStr>,
    ): PromisedResult<
      ReadonlyArray<SoftStr>,
      SsgError | Defect
    > =>
      generateStatic(spec.router(paths))({
        paths,
        outDir: opts.outDir,
      }),
    (
      pages: ReadonlyArray<SoftStr>,
    ): PromisedResult<
      ReadonlyArray<SoftStr>,
      SsgError | Defect
    > =>
      copyAssets(opts.assetsDir)(
        opts.outDir,
      ).then(
        mapResult(
          (
            assets: ReadonlyArray<SoftStr>,
          ): ReadonlyArray<SoftStr> => [
            ...pages,
            ...assets,
          ],
        ),
      ),
    (
      files: ReadonlyArray<SoftStr>,
    ): PromisedResult<
      ReadonlyArray<SoftStr>,
      SsgError
    > =>
      spec.reservePaneAssets
        ? checkPaneAssets(
            opts.outDir,
            files,
          ).then(mapResult(() => files))
        : Promise.resolve(ok(files)),
    (
      files: ReadonlyArray<string>,
    ): PromisedResult<
      ReadonlyArray<string>,
      SsgError
    > =>
      tryCatch(
        async () => {
          const added = await Promise.all(
            Array.from(
              spec.generatedAssets ?? [],
              async ([file, bytes]) => {
                const dest = join(
                  opts.outDir,
                  file,
                );
                await mkdir(dirname(dest), {
                  recursive: true,
                });
                // a `_headers` or `robots.txt` the site
                // already ships is kept: what the build adds
                // is appended (once), so no policy the site
                // set is lost
                await writeFile(
                  dest,
                  appendable.has(file) &&
                    existsSync(dest)
                    ? await appended(dest, bytes)
                    : bytes,
                );
                return dest;
              },
            ),
          );
          return [...files, ...added];
        },
        (e: unknown) =>
          writeFailed(opts.outDir, String(e)),
      )(undefined),
    (
      files: ReadonlyArray<SoftStr>,
    ): PromisedResult<
      ReadonlyArray<SoftStr>,
      SsgError
    > =>
      write404(opts.outDir)(
        spec.notFoundHtml,
      ).then(
        mapResult(
          (
            file: SoftStr,
          ): ReadonlyArray<SoftStr> => [
            ...files,
            file,
          ],
        ),
      ),
    // the pages' shared stylesheet and common scripts
    // become cached files (see shareAssets)
    (
      files: ReadonlyArray<SoftStr>,
    ): PromisedResult<
      ReadonlyArray<SoftStr>,
      SsgError
    > =>
      writeSharedAssets(
        opts.outDir,
        opts.base,
        spec.keepClasses ?? [],
      ).then(
        mapResult(
          (
            added: ReadonlyArray<SoftStr>,
          ): ReadonlyArray<SoftStr> => [
            ...files,
            ...added,
          ],
        ),
      ),
    (
      files: ReadonlyArray<SoftStr>,
    ): Result<BuildReport, never> =>
      ok<BuildReport>({
        outDir: opts.outDir,
        pages: files,
      }),
  );
