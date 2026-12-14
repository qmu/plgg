import { type DataPage } from "plggpress/Data/views";
import { nativePanes } from "plggpress/Press/usecase/nativePanes";
import {
  get,
  javascriptResponse,
} from "plgg-server";
import {
  builtins,
  islandPage,
  islandAsset,
  type Part,
} from "plggpress/SiteConfig/usecase/diagramFence";
import { join } from "node:path";
import {
  markdownFile,
  readMarkdownFile,
} from "plggpress/vendors/node/markdownFile";
import {
  type SoftStr,
  type Option,
  type Result,
  type PromisedResult,
  type InvalidError,
  ok,
  some,
  none,
  err,
  isOk,
  type Defect,
  pipe,
  getOr,
  mapErr,
  mapResult,
  chainResult,
  toOption,
  matchOption,
} from "plgg";
import {
  type Column,
  type Composition,
  restParam,
  spanParam,
  decodeComposition,
  injectNavigationScript,
} from "plggstrap";
import {
  type Html,
  renderToString,
} from "plggpress/framework";
import {
  type MarkdownDoc,
  renderMarkdownWithOptions,
} from "plggpress/framework";
import { asHighlighter } from "plggpress/framework";
import { pressRenderOptions } from "plggpress/SiteConfig/usecase/renderSeams";
import { homeHero } from "plggpress/theme/home";
import {
  type Web,
  type Handler,
  type Context,
  type HttpResponse,
  type HttpError,
  splitPath,
  query,
  htmlResponse,
  internalError,
  notFound,
} from "plggpress/framework";
import { buildRouter } from "plggpress/framework";
import { type SiteConfig } from "plggpress/SiteConfig/model/SiteConfig";
import {
  href,
  hrefFrom,
  unbase,
} from "plggpress/Href/usecase/href";
import { injectAppearanceScripts } from "plggpress/theme/appearanceScripts";
import { injectPwa } from "plggpress/Pwa/usecase/pwa";
import { markedBody } from "plggpress/Locate/usecase/markSpan";
import {
  shell,
  type HeadMetadata,
} from "plggpress/theme/shell";
import {
  type PageColumn,
  page,
} from "plggpress/theme/page";

/**
 * One column of a composition after its source rendered:
 * the route it came from (which the strip marks, so the
 * client runtime can compare screen to URL) and the
 * document itself.
 */
type RenderedColumn = HeadMetadata &
  Readonly<{
    route: SoftStr;
    span: Option<SoftStr>;
    body: Html<never>;

    parts: readonly Part[];
  }> &
  (
    | Readonly<{ kind: "data" }>
    | Readonly<{
        kind: "markdown";
        frontmatter: MarkdownDoc["frontmatter"];
      }>
  );

/**
 * The source `*.md` candidates a route path can have come
 * from — the exact inverse of `discoverPaths`'
 * route-mapping, which collapses BOTH `foo.md` and
 * `foo/index.md` onto `/foo/`. The root `/` is `index.md`;
 * every other path is tried as `<segs>.md` first, then
 * `<segs>/index.md`. Reading whichever exists keeps the
 * handler generic — it reconstructs the file from the
 * request path alone, so one handler serves every route.
 */
export const candidateFiles = (
  contentDir: SoftStr,
  path: SoftStr,
): ReadonlyArray<SoftStr> =>
  pipe(
    splitPath(path),
    (
      segs: ReadonlyArray<SoftStr>,
    ): ReadonlyArray<SoftStr> =>
      segs.length === 0
        ? [join(contentDir, "index.md")]
        : [
            join(contentDir, ...segs) + ".md",
            join(contentDir, ...segs, "index.md"),
          ],
  );

/**
 * The place a route's page is WRITTEN from, in the form
 * {@link hrefFrom} reads: `/guide/dsl` (no trailing slash)
 * for a page that is its own file, `/guide/` for a
 * folder's `index.md`. The route alone cannot tell —
 * `foo.md` and `foo/index.md` are the same route — and the
 * two resolve `./x` differently, so the file on disk
 * decides, by the same precedence {@link candidateFiles}
 * reads in.
 */
export const linkPlace = (
  contentDir: SoftStr,
  route: SoftStr,
): SoftStr =>
  pipe(
    splitPath(route),
    (segs: ReadonlyArray<SoftStr>): SoftStr =>
      segs.length === 0
        ? "/"
        : isOk(
              markdownFile(
                contentDir,
                join(contentDir, ...segs) + ".md",
              ),
            )
          ? "/" + segs.join("/")
          : "/" + segs.join("/") + "/",
  );

/**
 * Reads one `*.md` file, lifting any fs throw (a missing
 * candidate, a permission error) into an
 * {@link HttpError} — never an escaped exception.
 */
const readOne = (
  contentDir: SoftStr,
  file: SoftStr,
): PromisedResult<SoftStr, HttpError> =>
  readMarkdownFile(contentDir, file).then(
    (
      source: SoftStr,
    ): Result<SoftStr, HttpError> => ok(source),
    (
      error: unknown,
    ): Result<SoftStr, HttpError> =>
      err(internalError(String(error))),
  );

/**
 * Tries the candidate source files in order, returning the
 * first that reads. A `discoverPaths`-found route always
 * has a backing file, so this normally hits the first (or
 * second) candidate; the seed `notFound` is the value
 * returned only if every candidate is unreadable.
 */
const readSource = (
  contentDir: SoftStr,
  files: ReadonlyArray<SoftStr>,
): PromisedResult<SoftStr, HttpError> =>
  files.reduce(
    (
      acc: PromisedResult<SoftStr, HttpError>,
      file: SoftStr,
    ): PromisedResult<SoftStr, HttpError> =>
      acc.then(
        (
          soFar: Result<SoftStr, HttpError>,
        ): PromisedResult<SoftStr, HttpError> =>
          isOk(soFar)
            ? Promise.resolve(soFar)
            : readOne(contentDir, file),
      ),
    Promise.resolve(
      err<HttpError>(notFound(files.join(", "))),
    ),
  );

/**
 * Composes one page: wrap the composition's rendered
 * Markdown bodies in the {@link page} layout (the
 * sidebar-first shell marked at the route being rendered —
 * the landing page renders as ordinary prose through the
 * same shell, qmu.co.jp's model), then in the theme
 * document {@link shell} (which derives the `<title>` and
 * inlines the collected atomic CSS). `route` is the path
 * being rendered — the `activePath` the chrome marks —
 * threaded from the per-route handler.
 *
 * The `<title>`, the canonical link and the marked chrome
 * all follow the HEAD document alone, so opening columns
 * never changes what the page claims to be.
 */
type ProjectedPageColumn = PageColumn &
  Readonly<{ layout: "doc" | "home" | "sheet" }>;

const toPageColumn =
  (config: SiteConfig, base: SoftStr) =>
  (
    column: RenderedColumn,
  ): ProjectedPageColumn => {
    if (column.kind === "data")
      return {
        route: column.route,
        span: column.span,
        title: getOr(column.route)(
          column.firstHeading,
        ),
        body: column.body,
        layout: "doc",
      };
    const declared = getOr("")(
      column.frontmatter.layout,
    );
    const layout =
      declared === "home" || declared === "sheet"
        ? declared
        : "doc";
    return {
      route: column.route,
      span: column.span,
      title: pipe(
        column.firstHeading,
        getOr(
          column.frontmatter.layout.__tag ===
            "Some" &&
            column.frontmatter.layout.content ===
              "home"
            ? config.title
            : column.route,
        ),
      ),
      sheet: layout === "sheet",
      layout,
      description: column.frontmatter.description,
      hero: homeHero(
        base,
        column.frontmatter.layout,
        column.frontmatter.data,
      ),
      body: column.body,
    };
  };

type EmitPaneHead = (
  discoveredPath: SoftStr,
  column: ProjectedPageColumn,
) => Result<void, Defect>;

const pageView = (
  config: SiteConfig,
  base: SoftStr,
  head: RenderedColumn,
  rest: ReadonlyArray<RenderedColumn>,
  route: SoftStr,
  nativeReader: boolean,
): Html<never> =>
  shell(
    config,
    head,
    page(
      config,
      [head, ...rest].map(
        toPageColumn(config, base),
      ),
      route,
      base,
    ),
    nativeReader,
  );

/**
 * Both head and subsequent columns resolve generated data pages
 * before falling back to Markdown. The route is unbased
 * first, because a column the browser named came from an
 * `href`-resolved link (always base-prefixed) while the
 * router's routes never are.
 */
export type DataRoutes = Readonly<{
  pages: ReadonlyMap<string, DataPage>;
  alternates: ReadonlyMap<string, string>;
}>;
const renderColumn =
  (
    contentDir: SoftStr,
    config: SiteConfig,
    base: SoftStr,
    parts: readonly Part[],
    data: DataRoutes,
  ) =>
  (
    column: Column,
  ): PromisedResult<
    RenderedColumn,
    HttpError
  > => {
    const route = bareRoute(
      unbase(base)(column.route),
    );
    const generated = data.pages.get(route);
    const api = data.alternates.get(route);
    const shared = {
      route: column.route,
      span: column.span,
      ...(api ? { api } : {}),
    };
    if (generated)
      return Promise.resolve(
        ok({
          ...shared,
          kind: "data",
          body: generated.body,
          firstHeading: some(generated.title),
          parts: [],
        }),
      );
    return readSource(
      contentDir,
      candidateFiles(
        contentDir,
        unbase(base)(column.route),
      ),
    ).then(
      chainResult(
        (
          source: SoftStr,
        ): Result<RenderedColumn, HttpError> => {
          const used = new Set<Part>();
          return pipe(
            renderMarkdownWithOptions(
              pressRenderOptions(
                config,
                asHighlighter(),
                // a page's relative links are written
                // from its own place, not from wherever
                // its column happens to be shown
                hrefFrom(
                  base,
                  linkPlace(
                    contentDir,
                    unbase(base)(column.route),
                  ),
                ),
                parts,
                (message) =>
                  console.warn(
                    column.route + ": " + message,
                  ),
                used,
              ),
            )(source),
            mapErr(
              (e: InvalidError): HttpError =>
                internalError(e.content.message),
            ),
            mapResult(
              (
                doc: MarkdownDoc,
              ): RenderedColumn => ({
                ...shared,
                body: markedBody(
                  doc.body,
                  column.span,
                ),
                kind: "markdown",
                firstHeading: doc.firstHeading,
                frontmatter: doc.frontmatter,
                parts: [...used],
              }),
            ),
          );
        },
      ),
    );
  };

/**
 * The columns to the head's right that actually rendered.
 * A composition URL is untrusted input — typed by hand,
 * truncated by a chat client, or naming a page that has
 * since been deleted — so a column that cannot be read is
 * DROPPED from the strip rather than turned into an error
 * page. The head keeps the ordinary 404/500 behaviour: the
 * URL's own path is a page, and a missing page is a 404.
 */
const rendered = (
  results: ReadonlyArray<
    Result<RenderedColumn, HttpError>
  >,
): ReadonlyArray<RenderedColumn> =>
  results.reduce<ReadonlyArray<RenderedColumn>>(
    (
      acc: ReadonlyArray<RenderedColumn>,
      result: Result<RenderedColumn, HttpError>,
    ): ReadonlyArray<RenderedColumn> =>
      pipe(
        toOption(result),
        matchOption(
          (): ReadonlyArray<RenderedColumn> =>
            acc,
          (
            column: RenderedColumn,
          ): ReadonlyArray<RenderedColumn> => [
            ...acc,
            column,
          ],
        ),
      ),
    [],
  );

/**
 * The shared route handler: decode the COMPOSITION the URL
 * carries (its own path is the head column; `c` and `q`
 * decorate it), render every column, wrap via the theme,
 * and answer an `htmlResponse`. A parse failure in the head
 * folds to a typed {@link HttpError} (`internalError`) so
 * the SSG crawl short-circuits loudly. Reads everything
 * from the {@link Context}, so the same handler serves
 * every registered route — and no route is added for the
 * composition, which is a decoration of the pages that
 * already exist.
 */
/** A route with no slash at its end, so `/a` and `/a/`
 * are one page. */
const bareRoute = (route: SoftStr): SoftStr =>
  route.length > 1
    ? route.replace(/\/+$/, "")
    : route;

const pageHandler =
  (
    contentDir: SoftStr,
    config: SiteConfig,
    base: SoftStr,
    parts: readonly Part[],
    url: (part: Part) => string,
    known: ReadonlyMap<SoftStr, SoftStr>,
    emitPaneHead: Option<EmitPaneHead>,
    nativeReader: boolean,
    data: DataRoutes,
  ): Handler =>
  (
    c: Context,
  ): PromisedResult<HttpResponse, HttpError> => {
    const restQuery = pipe(c, query(restParam));
    const spanQuery = pipe(c, query(spanParam));
    return pipe(
      decodeComposition(
        c.req.path,
        restQuery,
        spanQuery,
      ),
      (
        composition: Composition,
      ): PromisedResult<
        HttpResponse,
        HttpError
      > =>
        Promise.all([
          renderColumn(
            contentDir,
            config,
            base,
            parts,
            data,
          )(composition.head),
          Promise.all(
            // a column to the right is a page of this site
            // or it is nothing: a route the site did not
            // register never becomes a file name
            composition.rest
              .filter((column: Column) =>
                known.has(
                  bareRoute(column.route),
                ),
              )
              .slice(0, 12)
              .map(
                renderColumn(
                  contentDir,
                  config,
                  base,
                  parts,
                  data,
                ),
              ),
          ).then(rendered),
        ]).then(
          ([head, rest]: readonly [
            Result<RenderedColumn, HttpError>,
            ReadonlyArray<RenderedColumn>,
          ]): Result<HttpResponse, HttpError> =>
            pipe(
              head,
              chainResult(
                (
                  column: RenderedColumn,
                ): Result<
                  RenderedColumn,
                  HttpError
                > => {
                  const discoveredPath =
                    known.get(
                      bareRoute(column.route),
                    );
                  if (
                    emitPaneHead.__tag ===
                      "None" ||
                    restQuery.__tag === "Some" ||
                    spanQuery.__tag === "Some" ||
                    discoveredPath === undefined
                  )
                    return ok(column);
                  const emitted =
                    emitPaneHead.content(
                      discoveredPath,
                      toPageColumn(
                        config,
                        base,
                      )(column),
                    );
                  return emitted.__tag === "Err"
                    ? err(
                        internalError(
                          emitted.content.content
                            .message,
                        ),
                      )
                    : ok(column);
                },
              ),
              mapResult(
                (
                  column: RenderedColumn,
                ): HttpResponse =>
                  htmlResponse(
                    injectNavigationScript(
                      injectPwa(
                        config,
                        base,
                      )(
                        injectAppearanceScripts(
                          islandPage(
                            renderToString(
                              pageView(
                                config,
                                base,
                                column,
                                rest,
                                c.req.path,
                                nativeReader,
                              ),
                            ),
                            [
                              ...column.parts,
                              ...rest.flatMap(
                                (c) => c.parts,
                              ),
                            ],
                            url,
                          ),
                        ),
                      ),
                      nativeReader
                        ? base
                        : undefined,
                    ),
                  ),
              ),
            ),
        ),
    );
  };

/**
 * The internal content router: the framework's
 * {@link buildRouter} assembly — ONE GET route per
 * `discoverPaths` result, every route bound to the shared
 * {@link pageHandler} (the press content→render→layout
 * specifics). Feeding the same `paths` to
 * `generateStatic` renders exactly the routes registered
 * here — the crawl can never 404. Pure data; no
 * filesystem touch until a handler runs (acceptable
 * `node:fs` in the build tool, never in the pure Ssg
 * core).
 */
export const pressRouter = (
  contentDir: SoftStr,
  config: SiteConfig,
  base: SoftStr,
  paths: readonly string[],
  parts: readonly Part[] = builtins,
  emit?: (part: Part) => string,
  emitPaneHead: Option<EmitPaneHead> = none(),
  nativeReader: boolean = nativePanes(),
  data: DataRoutes = {
    pages: new Map(),
    alternates: new Map(),
  },
): Web => {
  const router = (url: (part: Part) => string) =>
    buildRouter(
      paths,
      pageHandler(
        contentDir,
        config,
        base,
        parts,
        url,
        new Map(
          paths.map((path) => [
            bareRoute(path),
            path,
          ]),
        ),
        emitPaneHead,
        nativeReader,
        data,
      ),
    );
  if (emit) return router(emit);
  const assets = new Map(
    parts.map((part) => [
      part,
      islandAsset(part),
    ]),
  );
  const url = (part: Part) =>
    href(base)(
      "/" +
        (assets.get(part) ?? islandAsset(part))
          .file,
    );
  return Array.from(assets).reduce(
    (app, [part, asset]) =>
      get(url(part), () =>
        Promise.resolve(
          ok(
            javascriptResponse(
              asset.bytes.toString("utf8"),
            ),
          ),
        ),
      )(app),
    router(url),
  );
};
