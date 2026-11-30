import {
  type SoftStr,
  type Option,
  getOr,
  none,
  fromNullable,
  pipe,
  matchOption,
} from "plgg";
import { type SiteConfig } from "plggpress/SiteConfig/model/SiteConfig";
import {
  type Pwa,
  type PwaIcon,
} from "plggpress/Pwa/model/Pwa";
import { href } from "plggpress/Href/usecase/href";

/** Where the build writes the app's three files. */
export const manifestFile =
  "manifest.webmanifest";
export const workerFile = "sw.js";
export const iconFile = "pwa-icon.svg";

/** The site's app settings, when it is an app at all. */
export const pwaOf = (
  config: SiteConfig,
): Option<Pwa> => config.pwa ?? none();

const attrValue = (s: SoftStr): SoftStr =>
  s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const themeColor = (pwa: Pwa): SoftStr =>
  pipe(pwa.themeColor, getOr("#000000"));

const backgroundColor = (pwa: Pwa): SoftStr =>
  pipe(pwa.backgroundColor, getOr("#ffffff"));

/**
 * The icon drawn when the site names none: the title's
 * first letter, light on the theme colour. An SVG with
 * `sizes: any` serves every size a browser asks for.
 */
export const defaultIcon = (
  config: SiteConfig,
  pwa: Pwa,
): SoftStr =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' +
  '<rect width="512" height="512" fill="' +
  attrValue(themeColor(pwa)) +
  '"/><text x="256" y="256" text-anchor="middle" ' +
  'dominant-baseline="central" font-family="system-ui,sans-serif" ' +
  'font-size="300" fill="' +
  attrValue(backgroundColor(pwa)) +
  '">' +
  attrValue(
    pipe(
      fromNullable(Array.from(config.title)[0]),
      getOr("?"),
    ),
  ) +
  "</text></svg>";

const iconsOf = (
  base: SoftStr,
  pwa: Pwa,
): ReadonlyArray<
  Readonly<Record<string, string>>
> =>
  pipe(
    pwa.icons,
    matchOption(
      (): ReadonlyArray<
        Readonly<Record<string, string>>
      > => [
        {
          src: href(base)("/" + iconFile),
          sizes: "any",
          type: "image/svg+xml",
          purpose: "any",
        },
      ],
      (
        icons: ReadonlyArray<PwaIcon>,
      ): ReadonlyArray<
        Readonly<Record<string, string>>
      > =>
        icons.map((i: PwaIcon) => ({
          src: href(base)(i.src),
          sizes: i.sizes,
          type: i.type,
          ...pipe(
            i.purpose,
            matchOption(
              (): Readonly<
                Record<string, string>
              > => ({}),
              (p: SoftStr) => ({ purpose: p }),
            ),
          ),
        })),
    ),
  );

/** The web app manifest, as JSON text. */
export const manifestOf = (
  config: SiteConfig,
  base: SoftStr,
  pwa: Pwa,
): SoftStr =>
  JSON.stringify({
    name: config.title,
    short_name: pipe(
      pwa.shortName,
      getOr(config.title),
    ),
    description: config.description,
    start_url: href(base)("/"),
    scope: href(base)("/"),
    display: "standalone",
    theme_color: themeColor(pwa),
    background_color: backgroundColor(pwa),
    icons: iconsOf(base, pwa),
  });

/**
 * A short stable tag for one build's content, so a new
 * build retires the old caches and an unchanged one
 * keeps them (FNV-1a over the given text).
 */
export const versionOf = (
  text: SoftStr,
): SoftStr =>
  Array.from(text)
    .reduce(
      (h: number, c: string): number =>
        Math.imul(
          h ^ c.charCodeAt(0),
          16777619,
        ) >>> 0,
      2166136261,
    )
    .toString(36);

/**
 * The service worker. Pages are fetched fresh and kept,
 * so a page read once reads again offline; anything
 * else from the site or its fonts is served from the
 * cache and refreshed behind. The home page and the
 * not-found page are kept at install, the latter
 * answering a page never read while offline.
 */
export const workerOf = (
  base: SoftStr,
  version: SoftStr,
): SoftStr => {
  const home = href(base)("/");
  const missing = href(base)("/404.html");
  return (
    "const C=" +
    JSON.stringify("plggpress-" + version) +
    ",H=" +
    JSON.stringify(home) +
    ",M=" +
    JSON.stringify(missing) +
    ",F=['https://fonts.googleapis.com','https://fonts.gstatic.com'];" +
    "self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.add(H).then(()=>c.add(M).catch(()=>{}))).then(()=>self.skipWaiting()));});" +
    "self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('plggpress-')&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});" +
    "self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);" +
    "const own=u.origin===location.origin;if(!own&&!F.includes(u.origin))return;" +
    "if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{if(res.ok){const k=res.clone();caches.open(C).then(c=>c.put(r,k));}return res;}).catch(()=>caches.match(r).then(m=>m||caches.match(M).then(x=>x||caches.match(H)))));return;}" +
    "e.respondWith(caches.open(C).then(c=>c.match(r).then(m=>{const n=fetch(r).then(res=>{if(res.ok||res.type==='opaque')c.put(r,res.clone());return res;}).catch(()=>m);return m||n;})));});"
  );
};

/**
 * Tells the page it belongs to an app: the manifest, the
 * bar colour, and the worker's registration. Inserted
 * before `</head>` after the SSR escaper, like the
 * appearance scripts; a site with no `pwa` is passed
 * through unchanged.
 */
export const injectPwa =
  (config: SiteConfig, base: SoftStr) =>
  (html: SoftStr): SoftStr =>
    pipe(
      pwaOf(config),
      matchOption(
        (): SoftStr => html,
        (pwa: Pwa): SoftStr =>
          html.includes("</head>")
            ? html.replace(
                "</head>",
                '<link rel="manifest" href="' +
                  attrValue(
                    href(base)(
                      "/" + manifestFile,
                    ),
                  ) +
                  '"><meta name="theme-color" content="' +
                  attrValue(themeColor(pwa)) +
                  '"><script>if("serviceWorker"in navigator)' +
                  "addEventListener('load',function(){navigator.serviceWorker.register(" +
                  JSON.stringify(
                    href(base)("/" + workerFile),
                  ) +
                  ",{scope:" +
                  JSON.stringify(
                    href(base)("/"),
                  ) +
                  "}).catch(function(){});});</script></head>",
              )
            : html,
      ),
    );
