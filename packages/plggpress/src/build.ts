import {
  type PromisedResult,
  type Defect,
} from "plgg";
import { type SsgError } from "plggpress/framework/ssg";
import { build as frameworkBuild } from "plggpress/framework";
import {
  type PressOptions,
  type BuildReport,
  appOptionsOf,
} from "plggpress/Press/model/PressOptions";
import { type DataViolations } from "plggpress/Data/schema";
import { type BrokenLinks } from "plggpress/CheckLinks/model/CheckLinks";
import { type ModelViolations } from "plggpress/ContentModel/model/ModelViolation";
import { buildSpecOf } from "plggpress/Press/usecase/appSpecs";

/**
 * Build the static site from a content corpus into
 * `opts.outDir`: the framework's framework build
 * (discover → link-check → render → assets → 404, one
 * typed transform pipeline that never throws) run with
 * the press {@link buildSpecOf} declaration — the
 * Markdown → highlight → theme router, the theme 404
 * body, and the docs link-check policy. `opts.base` is
 * threaded into the theme + injected `href` resolver so
 * the deploy base is applied in exactly one place. The
 * error channel folds to `SsgError | Defect |
 * BrokenLinks` at the edge.
 */
export const build = (
  opts: PressOptions,
): PromisedResult<
  BuildReport,
  | SsgError
  | Defect
  | BrokenLinks
  | DataViolations
  | ModelViolations
> =>
  frameworkBuild(
    appOptionsOf(opts),
    buildSpecOf(
      opts.config,
      opts.contentDir,
      opts.base,
      opts.parts,
      opts.configDir,
      opts.assetsDir,
    ),
  );
