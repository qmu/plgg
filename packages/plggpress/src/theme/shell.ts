import { siteJoining } from "plggpress/SiteConfig/model/SiteConfig";
import {
  type Option,
  type SoftStr,
  pipe,
  getOr,
  matchOption,
} from "plgg";
import {
  type Html,
  html,
  head,
  body as bodyEl,
  title,
  style,
  meta,
  link,
  slot,
  text,
  attr,
  class_,
  collectCss,
} from "plggpress/framework";
import {
  type SiteConfig,
  type Language,
} from "plggpress/SiteConfig/model/SiteConfig";
import { href } from "plggpress/Href/usecase/href";
import { pageUrl } from "plggpress/Sitemap/usecase/sitemap";
import { baseCss } from "plggpress/theme/baseCss";
import { sharedStyleAttr } from "plggpress/framework/Build/usecase/shareAssets";
import {
  type Appearance,
  kitCss,
  monochrome,
  partnersMeta,
  embeddersMeta,
  siteBodyClass,
} from "plggstrap";
import {
  type Theme,
  reducedMotionCss,
  syntaxCss,
  defaultTheme,
} from "plggpress/themeSupport/styleEntry";

export type HeadMetadata = Readonly<{
  firstHeading: Option<SoftStr>;
  api?: string;
  /**
   * The route this document is served at. Its canonical
   * link names this page; a document without one (the
   * 404) names none.
   */
  route?: SoftStr;
}>;

/**
 * The framework's stylesheet, ahead of {@link baseCss}:
 * plggstrap's KIT — the UI system (frame, columns, shared
 * strip, sidebar, prose structure) and the appearance that
 * dresses it, with the scheme and metric properties every
 * later `var()` resolves — then the reduced-motion reset
 * and the syntax-highlight properties. All escape-safe (no
 * `<`/`>`/`&`). The site's look IS the kit's; `baseCss`
 * only adds what a documentation site has beyond it.
 */
// plggpress passes the RESOLVED theme to the value-carrying
// emitters — the scheme, metric, and syntax CSS for the
// `--pm-*` design language. The theme is the monochrome qmu
// default, or a `SiteConfig` palette override (D3, made
// config-driven); `resolveTheme` picks it from the config.
// `reducedMotionCss`/`themeToggleCss` carry no theme values.
const frameworkCss = (
  theme: Theme,
  appearance: Appearance,
): SoftStr =>
  kitCss(theme, appearance) +
  reducedMotionCss +
  syntaxCss(theme);

/**
 * The theme a site RENDERS through: its validated
 * `SiteConfig` palette override when present, else
 * plggstrap's monochrome {@link defaultTheme}. This is the
 * one seam where the config's optional theme becomes the
 * concrete `Theme` the emitters bind to — no source edit.
 */
export const resolveTheme = (
  config: SiteConfig,
): Theme =>
  matchOption<Theme, Theme>(
    () => defaultTheme,
    (theme: Theme) => theme,
  )(config.theme);

/**
 * The appearance a site renders in: its config's, else
 * the framework's default.
 */
export const resolveAppearance = (
  config: SiteConfig,
): Appearance =>
  config.appearance?.__tag === "Some"
    ? config.appearance.content
    : monochrome;

/**
 * The page `<title>` text: the document's first H1
 * (the single consumer of {@link MarkdownDoc.firstHeading})
 * when present, else the site title — so the home page
 * and any heading-less page fall back to `config.title`.
 */
const titleOf = (
  config: SiteConfig,
  doc: HeadMetadata,
): SoftStr =>
  pipe(doc.firstHeading, getOr(config.title));

/**
 * The document `<head>`: charset + viewport metadata, a
 * base-aware `<link rel="canonical">` (routed through
 * {@link href} so the single deploy `base` is the only
 * place link prefixes are decided), the derived
 * `<title>`, and ONE `<style>` holding — in cascade order
 * — plggstrap's {@link frameworkCss} (scheme properties,
 * metrics, reduced-motion, toggle chrome), the bespoke
 * {@link baseCss} layout/prose sheet, then the body's
 * collected atomic CSS. The stylesheet text is a
 * {@link text} node, so the SSR escaper is its only gate
 * — sound because every layer stays escape-safe (no
 * `<`/`>`/`&`: plggstrap's emitters and `baseCss` use only
 * class/descendant selectors + `@media` + `var()`, and
 * {@link collectCss} emits the `.cHASH{prop:value}` atomic
 * subset), surviving escaping byte-for-byte.
 */
/**
 * The sites this page is joined to by columns, named in
 * the head for the navigation runtime to read: nothing
 * when none is configured.
 */
const joined = (
  name: SoftStr,
  origins: readonly { readonly origin: string }[],
): ReadonlyArray<Html<never, "meta">> =>
  origins.length
    ? [
        meta(
          [
            attr("name", name),
            attr(
              "content",
              origins
                .map((p) => p.origin)
                .join(" "),
            ),
          ],
          [],
        ),
      ]
    : [];
/**
 * WHAT THIS PAGE MAY HOLD IN A FRAME, said to the browser
 * when partners are named: the page's own site, its
 * partners, and the origins the site lists as framed
 * already. A column's frame that is sent anywhere else —
 * a partner's page redirecting to a stranger — is refused
 * by the browser itself, whatever the page's script does.
 */
const framed = (
  policy: ReturnType<typeof siteJoining>,
  nativeReader: boolean,
): ReadonlyArray<Html<never, "meta">> =>
  policy.partners.length === 0 &&
  (!nativeReader || !policy.embedders.length)
    ? []
    : [
        meta(
          [
            attr(
              "http-equiv",
              "Content-Security-Policy",
            ),
            attr(
              "content",
              [
                "frame-src 'self'",
                ...(nativeReader
                  ? []
                  : policy.partners.map(
                      (p) => p.origin,
                    )),
                ...policy.frames,
              ].join(" "),
            ),
          ],
          [],
        ),
      ];

/**
 * The page's own address as its canonical link: absolute
 * under the configured site `url`, root-relative without
 * one. The same string the sitemap lists for the page.
 */
const canonical = (
  config: SiteConfig,
  doc: HeadMetadata,
): ReadonlyArray<Html<never, "link">> =>
  doc.route === undefined
    ? []
    : [
        link(
          [
            attr("rel", "canonical"),
            attr(
              "href",
              pageUrl(
                config.url?.__tag === "Some"
                  ? config.url.content
                  : "",
                config.base,
              )(doc.route),
            ),
          ],
          [],
        ),
      ];

/**
 * A document served at no route of its own (the 404) asks
 * search engines to leave it out, in the place its
 * canonical link would stand.
 */
const unlisted = (
  doc: HeadMetadata,
): ReadonlyArray<Html<never, "meta">> =>
  doc.route === undefined
    ? [
        meta(
          [
            attr("name", "robots"),
            attr("content", "noindex"),
          ],
          [],
        ),
      ]
    : [];

const documentHead = (
  config: SiteConfig,
  doc: HeadMetadata,
  body: Html<never>,
  theme: Theme,
  nativeReader: boolean,
): Html<never, "head"> => {
  const hrefOf = href(config.base);
  const policy = siteJoining(config);
  return head(
    [],
    [
      meta([attr("charset", "utf-8")], []),
      meta(
        [
          attr("name", "viewport"),
          attr(
            "content",
            "width=device-width, initial-scale=1",
          ),
        ],
        [],
      ),
      title([], [text(titleOf(config, doc))]),
      ...(doc.api
        ? [
            link(
              [
                attr("rel", "alternate"),
                attr("type", "application/json"),
                attr("href", doc.api + ".json"),
              ],
              [],
            ),
            link(
              [
                attr("rel", "alternate"),
                attr("type", "text/markdown"),
                attr("href", doc.api + ".md"),
              ],
              [],
            ),
            link(
              [
                attr("rel", "service-desc"),
                attr(
                  "type",
                  "application/vnd.oai.openapi+json",
                ),
                attr(
                  "href",
                  hrefOf("/api/openapi.json"),
                ),
              ],
              [],
            ),
          ]
        : []),
      ...framed(policy, nativeReader),
      ...joined(partnersMeta, policy.partners),
      ...joined(embeddersMeta, policy.embedders),
      ...canonical(config, doc),
      ...unlisted(doc),
      link(
        [
          attr("rel", "preconnect"),
          attr(
            "href",
            "https://fonts.googleapis.com",
          ),
        ],
        [],
      ),
      link(
        [
          attr("rel", "preconnect"),
          attr(
            "href",
            "https://fonts.gstatic.com",
          ),
          attr("crossorigin", ""),
        ],
        [],
      ),
      link(
        [
          attr("rel", "stylesheet"),
          attr("href", fontsHref),
        ],
        [],
      ),
      // the sheet every page shares, marked so the build can
      // move it into one cached file (see shareAssets); the
      // page's own atomic rules follow in a style of their own
      style(
        [attr(sharedStyleAttr, "")],
        [
          text(
            frameworkCss(
              theme,
              resolveAppearance(config),
            ) +
              baseCss(
                theme,
                resolveAppearance(config),
              ),
          ),
        ],
      ),
      style([], [text(collectCss(body))]),
    ],
  );
};

/** The type the demo set as the house face: Inter with
 * Noto Sans JP, three weights. */
const fontsHref =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Noto+Sans+JP:wght@400;500;600&display=swap";

/**
 * The full `<html>` document SHELL for one rendered
 * Markdown page, authored purely from plgg-view's typed
 * document-shell builders — no general-builder escape
 * hatch. The pre-rendered page `body` (an opaque
 * `Html<never>` the content model can't statically
 * constrain — the {@link page} layout, which already
 * provides the `<nav>`/`<main>` landmarks) is handed to
 * the typed `<body class="vp">` through {@link slot}: a
 * `div`-pinned, Flow-assignable container that accepts
 * permissive children. The `vp` root class scopes the
 * injected {@link baseCss}.
 */
/**
 * The language this build is published in: the listed
 * language whose base is the site's own. Empty when the
 * site lists no languages.
 */
const pageLang = (
  config: SiteConfig,
): ReadonlyArray<SoftStr> =>
  config.languages === undefined
    ? []
    : matchOption(
        (): ReadonlyArray<SoftStr> => [],
        (
          ls: ReadonlyArray<Language>,
        ): ReadonlyArray<SoftStr> =>
          ls
            .filter(
              (l: Language) =>
                l.base === config.base,
            )
            .map((l: Language) => l.code),
      )(config.languages);

export const shell = (
  config: SiteConfig,
  doc: HeadMetadata,
  body: Html<never>,
  nativeReader: boolean = false,
): Html<never> =>
  html(
    pageLang(config)
      .slice(0, 1)
      .map((code: SoftStr) => attr("lang", code)),
    [
      documentHead(
        config,
        doc,
        body,
        resolveTheme(config),
        nativeReader,
      ),
      bodyEl(
        [class_("vp " + siteBodyClass)],
        [slot([], [body])],
      ),
    ],
  );
