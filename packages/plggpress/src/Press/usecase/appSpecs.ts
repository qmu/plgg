import { type DataRoutes } from "plggpress/router/pressRouter";
import {
  type DataViolations,
  violations,
} from "plggpress/Data/schema";
import {
  loadData,
  checkRoots,
} from "plggpress/vendors/node/dataFile";
import {
  emitApi,
  type PageSource,
} from "plggpress/Data/api";
import { dataPages } from "plggpress/Data/views";
import { siteLanguage } from "plggpress/theme/siteLabels";
import { nativePanes } from "plggpress/Press/usecase/nativePanes";
import { siteJoining } from "plggpress/SiteConfig/model/SiteConfig";
import {
  builtins,
  islandAsset,
  type Part,
} from "plggpress/SiteConfig/usecase/diagramFence";
import {
  checkPaneAddresses,
  panePageAsset,
  paneSiteAsset,
  paneSiteOf,
} from "plggpress/Pane/usecase/emitPaneJson";
import { paneHeaders } from "plggpress/Pane/usecase/paneHeaders";
import {
  paneKeepClasses,
  type PaneSite,
} from "plggstrap";
import { assetHref } from "plggpress/Href/usecase/href";
import {
  pagesSitemap,
  pagesSitemapFile,
  robotsSitemapLine,
  sitemapIndex,
  sitemapIndexFile,
} from "plggpress/Sitemap/usecase/sitemap";
import {
  type SoftStr,
  type Option,
  type Defect,
  type Result,
  type PromisedResult,
  some,
  none,
  ok,
  err,
  pipe,
  mapResult,
  matchResult,
  matchOption,
} from "plgg";
import { matchesAnyGlob } from "plggpress/Glob/usecase/matchGlob";
import { renderToString } from "plggpress/framework";
import { type Web } from "plggpress/framework";
import { type BuildSpec } from "plggpress/framework";
import {
  type SiteConfig,
  type SidebarItem,
  type Language,
} from "plggpress/SiteConfig/model/SiteConfig";
import { type BrokenLinks } from "plggpress/CheckLinks/model/CheckLinks";
import { collectPageLinks } from "plggpress/CheckLinks/usecase/collectPageLinks";
import { checkLinks } from "plggpress/CheckLinks/usecase/checkLinks";
import { type ContentModelBinding } from "plggpress/ContentModel/model/ContentModel";
import { type ModelViolations } from "plggpress/ContentModel/model/ModelViolation";
import {
  type Page,
  checkModels,
} from "plggpress/ContentModel/usecase/checkModels";
import { collectPages } from "plggpress/ContentModel/usecase/collectPages";
import { pressRouter } from "plggpress/router/pressRouter";
import { notFound } from "plggpress/theme/notFound";
import { injectAppearanceScripts } from "plggpress/theme/appearanceScripts";
import {
  pwaOf,
  injectPwa,
  manifestOf,
  workerOf,
  versionOf,
  defaultIcon,
  manifestFile,
  workerFile,
  iconFile,
} from "plggpress/Pwa/usecase/pwa";
import { type Pwa } from "plggpress/Pwa/model/Pwa";

/**
 * Only explicitly declared link items name host-served
 * routes. Recurse through every group without inheriting
 * a parent's kind: document children still get checked.
 */
const sidebarLinkRoutes = (
  items: ReadonlyArray<SidebarItem>,
): ReadonlyArray<SoftStr> =>
  items.flatMap((item) => [
    ...(item.kind?.__tag === "Some" &&
    item.kind.content === "link" &&
    item.link.__tag === "Some"
      ? [item.link.content]
      : []),
    ...sidebarLinkRoutes(item.items),
  ]);

/**
 * The press build declaration, stated once for every
 * entry point (`build`, the CLI): what plggpress — the
 * docs app — supplies to the framework's static build. The
 * router factory closes the validated config over
 * {@link pressRouter} (Markdown → highlight → theme), the
 * 404 body is the rendered theme {@link notFound} page,
 * and the link check is the press
 * {@link collectPageLinks} → {@link checkLinks} policy —
 * a broken internal link or `#anchor` fails the build
 * before anything is written. Sidebar items declared
 * with `kind: "link"` name routes the host site serves;
 * their absent documents do not fail the link check.
 */
/**
 * The build-time content-model check (D8): validates every
 * page under a bound directory against its model, when the
 * config declares any (`None` ⇒ skip, so existing configs
 * are unaffected). Runs after the link check, folding into
 * the same build error channel.
 */
const modelCheckOf =
  (config: SiteConfig, contentDir: SoftStr) =>
  (
    paths: ReadonlyArray<SoftStr>,
  ): PromisedResult<
    null,
    Defect | ModelViolations
  > =>
    matchOption<
      ReadonlyArray<ContentModelBinding>,
      PromisedResult<
        null,
        Defect | ModelViolations
      >
    >(
      () => Promise.resolve(ok(null)),
      (
        bindings: ReadonlyArray<ContentModelBinding>,
      ) =>
        collectPages(contentDir)(paths).then(
          matchResult<
            ReadonlyArray<Page>,
            Defect,
            Result<null, Defect | ModelViolations>
          >(
            (e: Defect) => err(e),
            (pages: ReadonlyArray<Page>) =>
              checkModels(pages, bindings),
          ),
        ),
    )(config.models);

/**
 * With a public `url` configured, the build lists its
 * pages for search engines: every build writes its own
 * pages to {@link pagesSitemapFile}, and the build at the
 * root base also writes the {@link sitemapIndexFile} over
 * each language's list and names it in robots.txt (added
 * to a robots.txt the site ships, see the framework build).
 */
const sitemapAssets = (
  config: SiteConfig,
  base: SoftStr,
  paths: ReadonlyArray<SoftStr>,
): ReadonlyArray<readonly [string, string]> => {
  if (config.url?.__tag !== "Some") return [];
  const origin = config.url.content;
  const pages: readonly [string, string] = [
    pagesSitemapFile,
    pagesSitemap(origin, base, paths),
  ];
  if (base !== "/") return [pages];
  const bases =
    config.languages?.__tag === "Some"
      ? config.languages.content.map(
          (l: Language): SoftStr => l.base,
        )
      : [];
  return [
    pages,
    [
      sitemapIndexFile,
      sitemapIndex(origin, ["/", ...bases]),
    ],
    ["robots.txt", robotsSitemapLine(origin)],
  ];
};

export const buildSpecOf = (
  config: SiteConfig,
  contentDir: SoftStr,
  base: SoftStr,
  parts: readonly Part[] = builtins,
  configDir = "",
  assetsDir = "",
): BuildSpec<
  | Defect
  | BrokenLinks
  | ModelViolations
  | DataViolations
> => {
  let routes: DataRoutes = {
    pages: new Map(),
    alternates: new Map(),
  };
  const generatedAssets = new Map<
    string,
    Uint8Array
  >();
  // Who may frame this site is the browser's to enforce,
  // told by a response header: only the configured
  // embedders, and the site itself.
  const embedders = siteJoining(
    config,
  ).embedders.map((p) => p.origin);
  const encode = (t: string) =>
    new TextEncoder().encode(t);
  if (embedders.length)
    generatedAssets.set(
      "_headers",
      encode(paneHeaders(embedders)),
    );
  const manifest: Result<
    Option<PaneSite>,
    Defect
  > = embedders.length
    ? mapResult(some<PaneSite>)(
        paneSiteOf(config, base),
      )
    : ok(none());
  const preparePanes = (
    paths: ReadonlyArray<SoftStr>,
  ): Result<void, Defect> => {
    if (manifest.__tag === "Err") return manifest;
    if (manifest.content.__tag === "None")
      return ok(undefined);
    const routes = checkPaneAddresses(
      manifest.content.content.base,
    )(paths);
    if (routes.__tag === "Err") return routes;
    const asset = paneSiteAsset(
      manifest.content.content,
    );
    if (asset.__tag === "Err") return asset;
    generatedAssets.set(
      asset.content.key,
      asset.content.bytes,
    );
    return ok(undefined);
  };
  // An app site carries its manifest and, with no icons
  // named, the icon drawn for it; the worker is written
  // once the pages are known, so its cache follows them.
  const pwa = pwaOf(config);
  pipe(
    pwa,
    matchOption(
      (): void => undefined,
      (p: Pwa): void => {
        generatedAssets.set(
          manifestFile,
          encode(manifestOf(config, base, p)),
        );
        if (p.icons.__tag === "None")
          generatedAssets.set(
            iconFile,
            encode(defaultIcon(config, p)),
          );
      },
    ),
  );
  const writeSitemaps = (
    site: SiteConfig,
    at: SoftStr,
    paths: ReadonlyArray<SoftStr>,
  ): void =>
    sitemapAssets(site, at, paths).forEach(
      ([file, text]) =>
        generatedAssets.set(file, encode(text)),
    );
  const urls = new Map<Part, string>();
  const url = (part: Part) => {
    const found = urls.get(part);
    if (found) return found;
    const { file, bytes } = islandAsset(part);
    generatedAssets.set(file, bytes);
    const path = assetHref(base)("/" + file);
    urls.set(part, path);
    return path;
  };
  return {
    generatedAssets,
    extraPaths: () =>
      Array.from(
        routes.pages.values(),
        (p) => p.links.route,
      ),
    reservePaneAssets: embedders.length > 0,
    router: (
      paths: ReadonlyArray<SoftStr>,
    ): Web => {
      writeSitemaps(config, base, paths);
      if (pwa.__tag === "Some")
        generatedAssets.set(
          workerFile,
          encode(
            workerOf(
              base,
              versionOf(
                [
                  ...paths,
                  ...generatedAssets.keys(),
                  String(Date.now()),
                ].join("\n"),
              ),
            ),
          ),
        );
      const site: Option<PaneSite> =
        manifest.__tag === "Ok"
          ? manifest.content
          : none();
      return pressRouter(
        contentDir,
        config,
        base,
        paths,
        parts,
        url,
        site.__tag === "Some"
          ? some((discoveredPath, column) => {
              const asset = panePageAsset(
                config,
                site.content,
                discoveredPath,
                column,
              );
              if (asset.__tag === "Err")
                return asset;
              generatedAssets.set(
                asset.content.key,
                asset.content.bytes,
              );
              return ok(undefined);
            })
          : none(),
        nativePanes(),
        routes,
      );
    },
    notFoundHtml: injectPwa(
      config,
      base,
    )(
      injectAppearanceScripts(
        renderToString(notFound(config)),
      ),
    ),
    keepClasses: [
      ...(config.keepClasses?.__tag === "Some"
        ? config.keepClasses.content
        : []),
      ...(siteJoining(config).partners.length
        ? paneKeepClasses
        : []),
    ],
    excludePath: pipe(
      config.srcExclude,
      matchOption(
        (): Option<(path: SoftStr) => boolean> =>
          none(),
        (
          patterns: ReadonlyArray<SoftStr>,
        ): Option<(path: SoftStr) => boolean> =>
          some(matchesAnyGlob(patterns)),
      ),
    ),
    linkCheck: some(
      async (
        paths: readonly string[],
      ): PromisedResult<
        unknown,
        | Defect
        | BrokenLinks
        | ModelViolations
        | DataViolations
      > => {
        const sources: PageSource[] = [];
        const declared = config.data;
        const collected = await collectPageLinks(
          contentDir,
          base,
          config,
          parts,
          declared?.__tag === "Some"
            ? (route, doc, source) =>
                sources.push({
                  route,
                  doc,
                  source,
                })
            : undefined,
        )(paths);
        if (collected.__tag === "Err")
          return collected;
        const pages = [...collected.content];
        if (declared?.__tag === "Some") {
          const checked = checkRoots(
            assetsDir,
            paths,
          );
          if (checked.__tag === "Err")
            return checked;
          const loaded = loadData(
            configDir,
            declared.content,
          );
          if (loaded.__tag === "Err")
            return loaded;
          const generated = dataPages(
            loaded.content,
            base,
          );
          const language = siteLanguage(config);
          const api = emitApi(
            loaded.content,
            generated,
            sources,
            base,
            language.__tag === "Some"
              ? language.content.code
              : "ja",
            config.title,
            generatedAssets,
          );
          if (api.__tag === "Err") return api;
          routes = {
            pages: generated,
            alternates: api.content,
          };
          for (const page of generated.values())
            pages.push(page.links);
          const prefix = assetHref(base)("/api/");
          const urls = new Set(
            Array.from(
              generatedAssets.keys(),
              (k) =>
                assetHref(base)(
                  "/" +
                    k
                      .split("/")
                      .map(encodeURIComponent)
                      .join("/"),
                ),
            ),
          );
          const missing = pages.flatMap((p) =>
            p.links
              .filter(
                (link) =>
                  link.startsWith(prefix) &&
                  !urls.has(
                    link.replace(/[?#].*$/, ""),
                  ),
              )
              .map((link) => ({
                file: p.route,
                pointer: "",
                reason:
                  "unknown API asset " + link,
              })),
          );
          if (missing.length)
            return err(violations(missing));
          const headers =
            assetHref(base)("/api/*.md") +
            "\n  Content-Type: text/markdown; charset=utf-8\n";
          generatedAssets.set(
            "_headers",
            encode(
              (embedders.length
                ? paneHeaders(embedders)
                : "") + headers,
            ),
          );
        }
        const prepared = preparePanes(
          pages.map((p) => p.route),
        );
        if (prepared.__tag === "Err")
          return prepared;
        if (
          manifest.__tag === "Ok" &&
          manifest.content.__tag === "Some"
        ) {
          for (const {
            title,
            body,
            links,
          } of routes.pages.values()) {
            const pane = panePageAsset(
              config,
              manifest.content.content,
              links.route,
              {
                title,
                body,
                route: links.route,
                span: none(),
                layout: "doc",
              },
            );
            if (pane.__tag === "Err") return pane;
          }
        }
        const links = checkLinks(
          base,
          config.linkIgnore.__tag === "Some"
            ? matchesAnyGlob(
                config.linkIgnore.content,
              )
            : () => false,
          config.sidebar.flatMap((group) =>
            sidebarLinkRoutes(group.items),
          ),
        )(pages);
        return links.__tag === "Err"
          ? links
          : modelCheckOf(
              config,
              contentDir,
            )(paths);
      },
    ),
  };
};
