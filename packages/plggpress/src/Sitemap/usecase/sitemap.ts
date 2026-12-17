import { type SoftStr } from "plgg";
import { href } from "plggpress/Href/usecase/href";

/**
 * The address a page is served at: the build writes every
 * route as `<route>/index.html`, and the host answers it
 * at the directory with a trailing slash, so a route
 * without one (a data page's `/api/x`) is given one. The
 * page's canonical link and its sitemap entry are this
 * same string, so the two never disagree.
 */
export const pagePath =
  (base: SoftStr) =>
  (route: SoftStr): SoftStr => {
    const path = href(base)(route);
    return path.endsWith("/") ? path : path + "/";
  };

/**
 * {@link pagePath} made absolute under the site's public
 * origin when one is configured, root-relative otherwise.
 */
export const pageUrl =
  (origin: SoftStr, base: SoftStr) =>
  (route: SoftStr): SoftStr =>
    origin + pagePath(base)(route);

const escapeXml = (text: SoftStr): SoftStr =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

const xmlHead =
  '<?xml version="1.0" encoding="UTF-8"?>\n';

/**
 * The file one build lists its own pages in. A site built
 * once per language writes one per language directory.
 */
export const pagesSitemapFile =
  "sitemap-pages.xml";

/** The sitemap the site names in robots.txt. */
export const sitemapIndexFile = "sitemap.xml";

/**
 * The pages of one build, each at the address its
 * canonical link names. Duplicates collapse.
 */
export const pagesSitemap = (
  origin: SoftStr,
  base: SoftStr,
  routes: ReadonlyArray<SoftStr>,
): SoftStr =>
  xmlHead +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [...new Set(routes.map(pageUrl(origin, base)))]
    .sort()
    .map(
      (loc: SoftStr) =>
        `<url><loc>${escapeXml(loc)}</loc></url>\n`,
    )
    .join("") +
  "</urlset>\n";

/**
 * The root sitemap: an index of every language
 * directory's {@link pagesSitemapFile}, so a site built
 * once per language is found whole from one address.
 */
export const sitemapIndex = (
  origin: SoftStr,
  bases: ReadonlyArray<SoftStr>,
): SoftStr =>
  xmlHead +
  '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [...new Set(bases)]
    .map(
      (base: SoftStr) =>
        `<sitemap><loc>${escapeXml(
          origin +
            pagePath(base)("/") +
            pagesSitemapFile,
        )}</loc></sitemap>\n`,
    )
    .join("") +
  "</sitemapindex>\n";

/** The robots.txt line that names the sitemap. */
export const robotsSitemapLine = (
  origin: SoftStr,
): SoftStr =>
  `Sitemap: ${origin}/${sitemapIndexFile}\n`;
