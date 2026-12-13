import { type SoftStr } from "plgg";
import {
  sidebarFoldClass,
  sidebarMinAttr,
} from "plggpress/theme/navBar";
import {
  shellClass,
  shellFoldClass,
} from "plggstrap";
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
type AppearanceHooks = Readonly<{
  shell: string;
  scheme: string;
  pressFold: string;
  fold: string;
  min: string;
  schemeKey: string;
  sidebarKey: string;
}>;

const wireAppearance = (
  hooks: AppearanceHooks,
): void => {
  const root = document.documentElement;
  const host =
    document.querySelector<HTMLElement>(
      "." + hooks.shell,
    );
  if (
    host &&
    host.querySelector("." + hooks.pressFold)
  )
    host.toggleAttribute(
      hooks.min,
      root.hasAttribute(hooks.min),
    );
  root.removeAttribute(hooks.min);
  const expanded = (shell: HTMLElement): void => {
    for (const button of shell.querySelectorAll(
      "." + hooks.fold,
    ))
      button.setAttribute(
        "aria-expanded",
        String(!shell.hasAttribute(hooks.min)),
      );
  };
  if (host) expanded(host);
  const remember = (
    key: string,
    value: string,
  ): void => {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* storage is optional */
    }
  };
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element))
      return;
    const control = event.target;
    if (control.closest("." + hooks.scheme)) {
      remember(
        hooks.schemeKey,
        root.classList.toggle("dark")
          ? "dark"
          : "light",
      );
      return;
    }
    const button = control.closest(
      "." + hooks.fold,
    );
    const shell = button?.closest<HTMLElement>(
      "." + hooks.shell,
    );
    if (
      !shell ||
      !button?.classList.contains(hooks.pressFold)
    )
      return;
    const minimized = shell.toggleAttribute(
      hooks.min,
    );
    expanded(shell);
    if (shell === host)
      remember(
        hooks.sidebarKey,
        minimized ? "min" : "open",
      );
  });
};

const bodyWiringScript: SoftStr =
  "<script>(" +
  wireAppearance.toString() +
  ")(" +
  JSON.stringify({
    shell: shellClass,
    scheme: themeToggleClass,
    pressFold: sidebarFoldClass,
    fold: shellFoldClass,
    min: sidebarMinAttr,
    schemeKey: appearanceStorageKey,
    sidebarKey: sidebarStorageKey,
  }) +
  ");" +
  sidebarNavRevealScript +
  carouselInitScript +
  codeCopyInitScript +
  connectorCopyInitScript +
  docChromeInitScript(defaultTheme, {
    closeButton: true,
    scopedSidebar: true,
  }) +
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
        () => bodyWiringScript + "</body>",
      )
    : withHead;
};
