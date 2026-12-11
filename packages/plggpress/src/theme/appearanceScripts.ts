import { type SoftStr } from "plgg";
import {
  sidebarFoldClass,
  sidebarMinAttr,
} from "plggpress/theme/navBar";
import {
  themeToggleClass,
  appearanceStorageKey,
  injectAppearanceScript,
  sidebarNavRevealScript,
  carouselInitScript,
  codeCopyInitScript,
  connectorCopyInitScript,
  docChromeInitScript,
  defaultTheme,
} from "plggpress/themeSupport/styleEntry";

/** Where the folded/open choice of the sidebar is kept. */
export const sidebarStorageKey: SoftStr =
  "plggpress-sidebar";

/**
 * The appearance-toggle WIRING script, injected at the END
 * of `<body>`. It binds every plggstrap
 * `.${themeToggleClass}` (both the rail and mobile-bar
 * toggles), flips the `dark` class on `<html>` on click,
 * and persists the choice under
 * {@link appearanceStorageKey} — the framework's preserved
 * appearance-storage key, sourced via `JSON.stringify` so
 * the literal is never re-typed here (D16). Nav and content
 * work fully without it; only the dark toggle needs JS.
 *
 * Dependency-free vanilla JS composed from plggstrap's
 * exported constants. **Upstream candidate (ticket 07
 * step 6):** if a second host clones this (the admin UI,
 * qmu.co.jp), lift it into plggstrap beside
 * `appearanceInitScript` / `applyScheme`; kept thin here
 * until then. Contains no `</script` inner sequence and is
 * injected AFTER the SSR escaper, so its `<`/`>` are literal
 * markup, not escaped content.
 */
const bodyWiringScript: SoftStr =
  "<script>(function(){var t=" +
  "document.querySelectorAll(" +
  JSON.stringify("." + themeToggleClass) +
  ");for(var i=0;i<t.length;i++){" +
  "t[i].addEventListener('click',function(){" +
  "var d=document.documentElement.classList" +
  ".toggle('dark');try{localStorage.setItem(" +
  JSON.stringify(appearanceStorageKey) +
  ",d?'dark':'light');}catch(e){}});}" +
  // the sidebar's fold control: flip the state on the
  // root, remember it, and tell assistive tech
  "var f=document.querySelectorAll(" +
  JSON.stringify("." + sidebarFoldClass) +
  "),h=document.documentElement,M=" +
  JSON.stringify(sidebarMinAttr) +
  ";if(!f.length)h.removeAttribute(M);" +
  "function s(){for(var i=0;i<f.length;i++)" +
  "f[i].setAttribute('aria-expanded'," +
  "h.hasAttribute(M)?'false':'true');}s();" +
  "for(var j=0;j<f.length;j++){" +
  "f[j].addEventListener('click',function(){" +
  "var m=h.toggleAttribute(M);s();" +
  "try{localStorage.setItem(" +
  JSON.stringify(sidebarStorageKey) +
  ",m?'min':'open');}catch(e){}});}" +
  "})();" +
  sidebarNavRevealScript +
  carouselInitScript +
  codeCopyInitScript +
  connectorCopyInitScript +
  docChromeInitScript(defaultTheme) +
  "</script>";

/**
 * Shuts the sidebar BEFORE first paint (in `<head>`)
 * unless the reader opened it: shut is the default, and
 * a reader who opened it does not watch it close and
 * open on every page.
 */
const sidebarInitScript: SoftStr =
  "<script>try{if(localStorage.getItem(" +
  JSON.stringify(sidebarStorageKey) +
  ")!=='open')document.documentElement.setAttribute(" +
  JSON.stringify(sidebarMinAttr) +
  ",'');}catch(e){}</script>";

/**
 * Inject the appearance scripts into a rendered page at the
 * render-to-string boundary — AFTER the SSR escaper, since
 * the scripts legitimately contain `<`/`>`/`&` and so cannot
 * ride through an escaped `text()` node. The no-FOUC head
 * script is plggstrap's ticket-04 contract
 * ({@link injectAppearanceScript}, inserted before
 * `</head>`); the toggle {@link bodyWiringScript} is
 * inserted before `</body>`. Idempotent guards: a page
 * missing either tag is passed through unchanged (the head
 * guard lives in `injectAppearanceScript`).
 */
export const injectAppearanceScripts = (
  html: SoftStr,
): SoftStr => {
  const themed = injectAppearanceScript(html);
  const withHead = themed.includes("</head>")
    ? themed.replace(
        "</head>",
        sidebarInitScript + "</head>",
      )
    : themed;
  return withHead.includes("</body>")
    ? withHead.replace(
        "</body>",
        bodyWiringScript + "</body>",
      )
    : withHead;
};
