import { dirname, resolve } from "node:path";
import { mapResult } from "plgg";
import { type SoftStr, type Defect } from "plgg";
import { type SsgError } from "plgg-server/ssg";
import {
  type AppOptions,
  type AppRunContext,
  runApp,
} from "plggpress/framework";
import {
  type SiteConfig,
  type BrokenLink,
  type BrokenLinks,
  type ModelViolations,
  type DataViolations,
  loadConfig,
  buildSpecOf,
} from "plggpress";
import { pressServeWebWithAuth } from "plgg-cms/server/pressServer";

/**
 * Renders a build failure as a one-line shell message. The
 * tagged `SsgError`/`Defect` union narrows on `__tag` — no
 * cast — so each variant surfaces its most useful field.
 */
const formatBuildError = (
  e:
    | SsgError
    | Defect
    | BrokenLinks
    | DataViolations
    | ModelViolations,
): SoftStr =>
  e.__tag === "DataViolations"
    ? e.content
        .map(
          (v) =>
            v.file +
            "#" +
            v.pointer +
            ": " +
            v.reason,
        )
        .join("\n")
    : e.__tag === "Defect"
      ? e.content.message
      : e.__tag === "BrokenLinks"
        ? `${e.content.broken.length} broken link(s): ${e.content.broken
            .map(
              (b: BrokenLink): SoftStr =>
                `${b.source} -> ${b.href} (${b.reason})`,
            )
            .join("; ")}`
        : e.__tag === "ModelViolations"
          ? `${e.content.length} content-model violation(s): ${e.content
              .map(
                (v): SoftStr =>
                  `${v.path}: ${v.reason}`,
              )
              .join("; ")}`
          : e.__tag === "WriteFailed"
            ? `${e.content.path}: ${e.content.message}`
            : `${e.__tag}: ${e.content.path}`;

/**
 * The plgg-cms CLI: the plggpress framework's pre-organized
 * app runner (argv parsing, command dispatch, the usage
 * banner, and the `Result`→exit-code fold are all the
 * framework's) declared with the dynamic-content specifics —
 * the `site.config.ts` loader, the deploy base from the
 * validated config, the {@link buildSpecOf} build
 * declaration, the {@link pressServeWebWithAuth}
 * served-router factory, and the press error formatter.
 *
 * plgg-cms is the DYNAMIC half, so it supplies a `serveWeb`
 * and gets both verbs against one `site.config.ts`:
 * - `build` — the SSG: renders every route to static files
 *   (the public reader path, D5's SSG/CDN half).
 * - `serve` — a persistent `node:http` instance rendering the
 *   SAME router live (D5's always-on half; the mount point for
 *   the `/api`, `/admin`, `/auth`, `/mcp` subtrees, composed
 *   in `pressServer.ts`). Config is loaded once at startup;
 *   no watch, no re-import.
 * - authoring hot-reload is a TOOLCHAIN concern — `plgg-bundle
 *   dev` via plggpress's `devEntry` — so plgg-cms ships no
 *   `dev` command, and `serve` is not its return.
 */
// A `.catch` chain, not a top-level `await`: this module is
// ALSO bundled to `dist/cli.es.js` (the shape the bin runs
// in a registry install), and the emitter wraps every module
// body in a synchronous registry closure where a
// module-level `await` is a syntax error. `runApp` already
// folds every typed failure to an exit code; the `.catch` is
// the single UNEXPECTED-throw edge (mirrors plgg-bundle's
// `main().catch`).
type Site = SiteConfig & { configDir: string };
runApp<
  Site,
  | Defect
  | BrokenLinks
  | DataViolations
  | ModelViolations
>({
  name: "plgg-cms",
  description:
    "dynamic content-management server",
  configFile: "site.config.ts",
  loadConfig: async (path) =>
    mapResult((config: SiteConfig) => ({
      ...config,
      configDir: dirname(resolve(path)),
    }))(await loadConfig(path)),
  context: (
    config: SiteConfig,
  ): AppRunContext => ({ base: config.base }),
  buildSpec: (config: Site, opts: AppOptions) =>
    buildSpecOf(
      config,
      opts.contentDir,
      opts.base,
      undefined,
      config.configDir,
      opts.assetsDir,
    ),
  serveWeb: (
    config: SiteConfig,
    opts: AppOptions,
  ) =>
    pressServeWebWithAuth(
      opts.contentDir,
      config,
      opts.base,
    ),
  formatError: formatBuildError,
}).catch((e: unknown) => {
  process.stderr.write(
    `plgg-cms: ${
      e instanceof Error ? e.message : String(e)
    }\n`,
  );
  process.exitCode = 1;
});
