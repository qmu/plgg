import {
  test,
  check,
  all,
  toBe,
  toContain,
} from "plgg-test";
import { some, none, isOk } from "plgg";
import { defineSite } from "plggpress/SiteConfig/model/SiteConfig";
import {
  injectPwa,
  manifestOf,
  workerOf,
  versionOf,
  defaultIcon,
} from "plggpress/Pwa/usecase/pwa";
import { type Pwa } from "plggpress/Pwa/model/Pwa";

const base = {
  title: "Guide",
  description: "the docs",
  base: "/docs/",
  nav: [],
  sidebar: [],
  social: [],
  dev: { allowedHosts: [] },
};

const site = (withPwa: boolean) => {
  const r = defineSite(
    withPwa
      ? {
          ...base,
          pwa: {
            shortName: "G",
            themeColor: "#123456",
          },
        }
      : base,
  );
  return isOk(r) ? r.content : undefined;
};

const pwa: Pwa = {
  shortName: some("G"),
  themeColor: some("#123456"),
  backgroundColor: none(),
  icons: none(),
};

const PAGE =
  "<html><head></head><body></body></html>";

test("a site without pwa is passed through", () => {
  const c = site(false);
  return check(
    c ? injectPwa(c, "/docs/")(PAGE) : "",
    toBe(PAGE),
  );
});

test("an app site links its manifest and registers its worker under the base", () => {
  const c = site(true);
  const out = c
    ? injectPwa(c, "/docs/")(PAGE)
    : "";
  return all([
    check(
      out,
      toContain(
        '<link rel="manifest" href="/docs/manifest.webmanifest">',
      ),
    ),
    check(out, toContain('content="#123456"')),
    check(out, toContain('"/docs/sw.js"')),
    check(out, toContain('{scope:"/docs/"}')),
  ]);
});

test("the manifest starts at the base and falls back to the drawn icon", () => {
  const c = site(true);
  const m = c
    ? JSON.parse(manifestOf(c, "/docs/", pwa))
    : {};
  return all([
    check(m.name, toBe("Guide")),
    check(m.short_name, toBe("G")),
    check(m.start_url, toBe("/docs/")),
    check(m.display, toBe("standalone")),
    check(
      m.icons[0].src,
      toBe("/docs/pwa-icon.svg"),
    ),
  ]);
});

test("the drawn icon wears the title's first letter", () => {
  const c = site(true);
  return check(
    c ? defaultIcon(c, pwa) : "",
    toContain(">G</text>"),
  );
});

test("the worker names its cache by version and keeps home and 404", () => {
  const w = workerOf("/docs/", "abc");
  return all([
    check(w, toContain('"plggpress-abc"')),
    check(w, toContain('"/docs/"')),
    check(w, toContain('"/docs/404.html"')),
  ]);
});

test("the version follows its text", () =>
  all([
    check(versionOf("a"), toBe(versionOf("a"))),
    check(
      versionOf("a") === versionOf("b"),
      toBe(false),
    ),
  ]));
