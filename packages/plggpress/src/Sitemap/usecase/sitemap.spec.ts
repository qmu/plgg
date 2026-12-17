import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import {
  pagePath,
  pageUrl,
  pagesSitemap,
  sitemapIndex,
  robotsSitemapLine,
} from "plggpress/Sitemap/usecase/sitemap";

test("a page's path is its route under the base, with the trailing slash it is served at", () =>
  all([
    check(pagePath("/")("/"), toBe("/")),
    check(
      pagePath("/")("/guide/intro/"),
      toBe("/guide/intro/"),
    ),
    check(
      pagePath("/en/")("/guide/intro/"),
      toBe("/en/guide/intro/"),
    ),
    check(
      pagePath("/")("/api/data"),
      toBe("/api/data/"),
    ),
    check(
      pageUrl("https://a.test", "/en/")("/"),
      toBe("https://a.test/en/"),
    ),
  ]));

test("one build's sitemap lists each page once, at its canonical address", () =>
  check(
    pagesSitemap("https://a.test", "/en/", [
      "/b/",
      "/",
      "/b/",
      "/q&a/",
    ]),
    toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        "<url><loc>https://a.test/en/</loc></url>\n" +
        "<url><loc>https://a.test/en/b/</loc></url>\n" +
        "<url><loc>https://a.test/en/q&amp;a/</loc></url>\n" +
        "</urlset>\n",
    ),
  ));

test("the root sitemap indexes every language's page list", () =>
  check(
    sitemapIndex("https://a.test", [
      "/",
      "/",
      "/en/",
    ]),
    toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        "<sitemap><loc>https://a.test/sitemap-pages.xml</loc></sitemap>\n" +
        "<sitemap><loc>https://a.test/en/sitemap-pages.xml</loc></sitemap>\n" +
        "</sitemapindex>\n",
    ),
  ));

test("robots.txt names the root sitemap", () =>
  check(
    robotsSitemapLine("https://a.test"),
    toBe("Sitemap: https://a.test/sitemap.xml\n"),
  ));
