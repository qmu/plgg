import { compactGroupsCss, mountCompactGroups } from "./sidebarGroups.ts";
import {
  columnAttr,
  docClass,
  embeddedAttr,
  foldClass,
  leavingAttr,
  shellHeadClass,
  shellMinAttr,
  stripAttr,
} from "plggmatic";

const chromeClass = "plggmatic-doc-chrome";
const actionsClass = "plggmatic-doc-actions";
const actionIcons = {
  more: "M4 8h.01M8 8h.01M12 8h.01",
  hide: "M4.5 4.5l7 7M11.5 4.5l-7 7",
  copy: "M5.5 5.5h7v8h-7zM10.5 3.5h-7v8",
  link: "M6.75 9.25l2.5-2.5m-4 4-.75.75a2.12 2.12 0 0 1-3-3l2-2a2.12 2.12 0 0 1 3 0m3 3a2.12 2.12 0 0 0 3 0l2-2a2.12 2.12 0 0 0-3-3l-.75.75",
} as const;

const actionIcon = (name: keyof typeof actionIcons): SVGSVGElement => {
  const namespace = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(namespace, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", name === "more" ? "2.5" : "1.25");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const path = document.createElementNS(namespace, "path");
  path.setAttribute("d", actionIcons[name]);
  svg.append(path);
  return svg;
};

const columnSelector = `[${columnAttr}]:not([${leavingAttr}])`;

const css = `
@property --pm-share-inset { syntax: "<length>"; inherits: true; initial-value: 0px }
@media (prefers-reduced-motion: reduce) { .${chromeClass} { transition: none } }
.${chromeClass} .vp-mobilebar { gap: .5rem; padding-inline: .5rem; z-index: 60 }
html:not([${embeddedAttr}]) .${chromeClass} .vp-mobilebar { display: flex }
.${chromeClass} .vp-mobilebar-home { flex: none; padding-inline: .15rem; background: transparent; color: var(--pm-text) }
.${chromeClass} .vp-sidebar :is(.vp-col-head, .vp-sidebar-foot) { display: none }
.plggmatic-sidebar-controls {
  display: flex; align-items: center; gap: .2rem; flex: none;
  padding: .5rem .7rem;
}
@media (min-width: 1024px) {
  [${shellMinAttr}] .plggmatic-sidebar-controls { display: none }
}
.${chromeClass} .plggmatic-sidebar-controls :is(.pm-theme-toggle, .pm-lang-toggle) {
  width: 2.75rem; height: 2.75rem; margin: 0; border: 0;
  border-block: .5rem solid transparent; border-radius: .35rem;
  background: none; background-clip: padding-box;
}
.${chromeClass} .plggmatic-sidebar-controls :is(.pm-theme-toggle, .pm-lang-toggle):hover {
  background-color: var(--pm-primary-base); color: var(--pm-surface);
}
@media (max-width: 479px) {
  .${chromeClass} .vp-mobilebar { gap: .25rem; padding-inline: .4rem }
}
.plggmatic-sidebar-toggle {
  display: grid; place-items: center; flex: none; width: 2rem; height: 2rem;
  padding: 0; border: 0; border-radius: .4rem;
  background: none; color: var(--pm-text); cursor: pointer;
}
.plggmatic-sidebar-toggle:hover { background-color: color-mix(in srgb, var(--pm-text) 7%, transparent); color: var(--pm-text) }
.plggmatic-sidebar-toggle span, .plggmatic-sidebar-toggle span::before, .plggmatic-sidebar-toggle span::after {
  display: block; width: 1.1rem; height: 1.5px; border-radius: 1px; background: currentColor;
  transition: transform .2s ease, background-color .2s ease;
}
.plggmatic-sidebar-toggle span { position: relative }
.plggmatic-sidebar-toggle span::before, .plggmatic-sidebar-toggle span::after { position: absolute; left: 0; content: "" }
.plggmatic-sidebar-toggle span::before { transform: translateY(-.36rem) }
.plggmatic-sidebar-toggle span::after { transform: translateY(.36rem) }
.plggmatic-sidebar-toggle[aria-expanded="true"] span { background: transparent }
.plggmatic-sidebar-toggle[aria-expanded="true"] span::before { transform: rotate(45deg) }
.plggmatic-sidebar-toggle[aria-expanded="true"] span::after { transform: rotate(-45deg) }
@media (prefers-reduced-motion: reduce) {
  .plggmatic-sidebar-toggle span, .plggmatic-sidebar-toggle span::before, .plggmatic-sidebar-toggle span::after { transition: none }
}
@media (min-width: 1024px) {
  .${chromeClass} { transition: --pm-share-inset .28s cubic-bezier(.2, .7, .2, 1) }
  .${chromeClass} .vp-sidebar { overflow: hidden; transition: visibility 0s }
  .${chromeClass} .vp-sidebar > * { min-width: 16rem }
  [${shellMinAttr}] .${chromeClass}, .${chromeClass}[${shellMinAttr}] { --pm-share-inset: 0px }
  [${shellMinAttr}] .${chromeClass} .vp-sidebar { visibility: hidden; border-right-width: 0; transition: visibility 0s .28s }
  [${shellMinAttr}] .${chromeClass} .vp-sidebar .pm-shell-body { display: block }
  [${shellMinAttr}] .${chromeClass} .plggmatic-compact-groups { display: none }
  [${shellMinAttr}] .${chromeClass} .vp-fill .vp-main > * { margin-inline: auto; max-width: 38rem; box-sizing: content-box; padding-inline: 0 }
}
@media (max-width: 1023px) {
  .${chromeClass} .vp-sidebar { top: 3rem; height: calc(100dvh - 3rem) }
  .${chromeClass} .vp-backdrop { top: 3rem }
}
.${chromeClass} .plggmatic-doc-strip-room { flex: none; width: 0; border: 0 }
.${chromeClass} .plggmatic-doc-trail-divider { color: var(--pm-muted); flex: none }
.${chromeClass} .plggmatic-doc-trail { flex: 1; min-width: 0; overflow: auto; scrollbar-width: none }
.${chromeClass} .plggmatic-doc-trail ol { display: flex; align-items: center; gap: .5rem; width: max-content; list-style: none; margin: 0; padding: 0 }
.${chromeClass} .plggmatic-doc-trail li { display: flex; align-items: center; gap: .5rem; font-size: .875rem }
.${chromeClass} .plggmatic-doc-trail li + li::before { content: "›"; color: var(--pm-muted) }
.${chromeClass} .plggmatic-doc-trail [aria-current] { font-weight: 400 }
.${chromeClass} .plggmatic-doc-trail button { border: 0; border-radius: .4rem; background: none; color: inherit; font: inherit; padding: .08rem .4rem; cursor: pointer; transition: background-color .15s ease }
.${chromeClass} .plggmatic-doc-trail button:is(:hover, :focus-visible), .${chromeClass} .vp-mobilebar-home:is(:hover, :focus-visible) { background: color-mix(in srgb, var(--pm-text) 7%, transparent); color: var(--pm-text) }
.${chromeClass} .vp-mobilebar-home { border-radius: .4rem; padding: .08rem .4rem }
.${chromeClass} .vp-col-head { border-bottom: 0; background: transparent }
.${chromeClass} .vp-content .vp-col-head { position: relative; align-items: center; overflow: visible; padding: .65rem .85rem .25rem 1.25rem; height: auto; min-height: 3rem }
.${chromeClass} .vp-content .vp-col-head:has(details[open]) { z-index: 2 }
.${chromeClass} .vp-col-title { color: var(--pm-text); font-size: 1.125rem; font-weight: 400; margin: 0 }
.${chromeClass} .plggmatic-doc-free-column { position: relative }
.${chromeClass} .plggmatic-doc-free-column > .vp-col-head { display: none }
.${chromeClass} .plggmatic-doc-free-column > .${actionsClass} {
  position: absolute; inset-block-start: .35rem; inset-inline-end: .5rem; z-index: 2;
}
.${chromeClass} .plggmatic-doc-free-column > .${actionsClass} summary { background: transparent }
.${chromeClass} .plggmatic-doc-free-column .${docClass} h1 { padding-inline-end: 2rem }
.${chromeClass} .vp-col-head:has(.${actionsClass}) .${foldClass} { display: none }
.${actionsClass} { flex: none; margin-inline-start: auto; position: relative }
.${actionsClass} summary {
  display: grid; place-items: center; width: 2rem; height: 2rem;
  border-radius: .3rem; list-style: none; cursor: pointer;
}
.${actionsClass} summary::-webkit-details-marker { display: none }
.${actionsClass} summary:hover, .${actionsClass}[open] summary,
.${chromeClass} .plggmatic-doc-free-column > .${actionsClass} summary:is(:hover, :focus-visible),
.${chromeClass} .plggmatic-doc-free-column > .${actionsClass}[open] summary {
  background: color-mix(in srgb, var(--pm-text) 9%, var(--pm-surface)); color: var(--pm-text);
}
.${actionsClass} svg { display: block; width: 1rem; height: 1rem; flex: none }
.${actionsClass} summary svg { width: 1.5rem; height: 1.5rem }
.${actionsClass} div {
  position: absolute; inset-inline-end: 0; z-index: 1; min-width: max-content;
  padding: .2rem; border: 1px solid var(--pm-primary-border); border-radius: .35rem;
  background: var(--pm-surface); color: var(--pm-text);
  box-shadow: 0 .2rem .65rem color-mix(in srgb, var(--pm-text) 12%, transparent);
}
.${actionsClass} button {
  display: flex; align-items: center; gap: .45rem; width: 100%;
  border: 0; border-radius: .2rem; padding: .3rem .45rem; background: none;
  color: inherit; text-align: start; font: inherit; font-size: .8125rem; line-height: 1.35; cursor: pointer;
}
.${actionsClass} button[hidden] { display: none }
.${actionsClass} button:hover { background: color-mix(in srgb, var(--pm-text) 7%, transparent); color: var(--pm-text) }
@media (pointer: coarse) {
  .plggmatic-sidebar-toggle, .${actionsClass} summary { width: 2.75rem; height: 2.75rem }
  .${actionsClass} button { min-height: 2.75rem }
}
.plggmatic-doc-status { position: fixed; inset: auto 1rem 1rem auto; z-index: 90; margin: 0; border: 1px solid var(--pm-primary-border); padding: .55rem .85rem; background: var(--pm-surface); color: var(--pm-text) }
.plggmatic-doc-status:empty { display: none }
`;

export const mountDocumentChrome = (): void => {
  const strip = document.querySelector<HTMLElement>(`[${stripAttr}]`);
  const shell = strip?.closest<HTMLElement>(".vp-shell");
  const bar = shell?.querySelector<HTMLElement>(".vp-mobilebar");
  const home = bar?.querySelector<HTMLAnchorElement>(".vp-mobilebar-home");
  if (!strip || !shell || !bar || !home || shell.classList.contains(chromeClass)) return;

  const english = document.documentElement.lang === "en";
  const label = (ja: string, en: string) => english ? en : ja;
  const drawerLabel = bar.querySelector(".vp-menu-btn");
  const drawer = shell.querySelector<HTMLInputElement>("#vp-menu-toggle");
  const sidebar = shell.querySelector<HTMLElement>(".vp-sidebar");
  const fold = sidebar?.querySelector<HTMLButtonElement>(".vp-fold-btn");
  if (drawerLabel && drawer && sidebar && fold) {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "plggmatic-sidebar-toggle";
    sidebar.id = "plggmatic-doc-sidebar";
    toggle.setAttribute("aria-controls", sidebar.id);
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    toggle.append(icon);

    const controls = document.createElement("div");
    controls.className = "plggmatic-sidebar-controls";
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", label("表示設定", "Display settings"));
    sidebar.append(controls);
    const closeGroups = mountCompactGroups(sidebar, controls, label("サイドバーのグループ", "Sidebar groups"));
    drawerLabel.replaceWith(toggle);
    for (const selector of [".pm-lang", ".pm-theme-toggle"]) {
      const control = bar.querySelector(selector);
      if (control) controls.append(control);
    }
    controls.querySelector(".pm-lang")?.setAttribute("data-opens", "up");

    const syncSidebar = () => {
      const expanded = desktop.matches
        ? !document.documentElement.hasAttribute(shellMinAttr)
        : drawer.checked;
      if (!desktop.matches || expanded) closeGroups();
      if (!expanded) {
        const language = controls.querySelector<HTMLDetailsElement>(".pm-lang");
        if (language) language.open = false;
      }
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.setAttribute(
        "aria-label",
        expanded
          ? label("サイドバーを閉じる", "Close sidebar")
          : label("サイドバーを開く", "Open sidebar"),
      );
    };
    toggle.addEventListener("click", () => {
      if (desktop.matches) fold.click();
      else drawer.click();
      syncSidebar();
    });
    drawer.addEventListener("change", syncSidebar);
    desktop.addEventListener("change", syncSidebar);
    syncSidebar();
  }

  const style = document.createElement("style");
  style.textContent = css + compactGroupsCss;
  document.head.append(style);
  const trail = document.createElement("nav");
  trail.className = "plggmatic-doc-trail";
  trail.setAttribute("aria-label", label("パンくず", "Breadcrumbs"));
  const path = document.createElement("ol");
  trail.append(path);
  const divider = document.createElement("span");
  divider.className = "plggmatic-doc-trail-divider";
  divider.setAttribute("aria-hidden", "true");
  divider.textContent = "›";
  home.after(divider, trail);
  const status = document.createElement("p");
  status.className = "plggmatic-doc-status";
  status.setAttribute("role", "status");
  shell.append(status);
  shell.classList.add(chromeClass);

  let statusTimeout: number | undefined;
  const announce = (message: string) => {
    window.clearTimeout(statusTimeout);
    status.textContent = message;
    statusTimeout = window.setTimeout(() => { status.textContent = ""; }, 2600);
  };
  const hrefFor = (col: HTMLElement) => {
    const route = col.getAttribute(columnAttr) ?? "/";
    return new URL(route.startsWith("/") ? route.slice(1) : route, home.href).href;
  };
  const columns = () => Array.from(strip.querySelectorAll<HTMLElement>(columnSelector));
  const closeMenus = (except?: EventTarget | null) => {
    for (const menu of strip.querySelectorAll<HTMLDetailsElement>(`.${actionsClass}[open]`)) {
      if (!(except instanceof Node) || !menu.contains(except)) menu.open = false;
    }
  };

  const addActions = (col: HTMLElement, mount: HTMLElement) => {
    const menu = document.createElement("details");
    menu.className = actionsClass;
    const summary = document.createElement("summary");
    summary.append(actionIcon("more"));
    menu.append(summary);
    const items = document.createElement("div");
    menu.append(items);
    const action = (icon: keyof typeof actionIcons, name: string, run: () => void) => {
      const button = document.createElement("button");
      button.type = "button";
      button.append(actionIcon(icon), name);
      button.addEventListener("click", () => {
        menu.open = false;
        summary.focus();
        run();
      });
      items.append(button);
      return button;
    };

    const hide = action("hide", label("カラムを閉じる", "Close column"), () => {
      col.querySelector<HTMLButtonElement>(`.${foldClass}`)?.click();
      const remaining = columns().pop();
      remaining?.querySelector<HTMLElement>(`.${actionsClass} summary`)?.focus();
    });
    hide.dataset.hideColumn = "";

    const copy = async (value: string, message: string) => {
      try {
        await navigator.clipboard.writeText(value);
        announce(message);
      } catch {
        announce(label("クリップボードにコピーできませんでした。", "Could not copy to the clipboard."));
      }
    };
    if (col.querySelector(`.vp-main`)) {
      action("copy", label("コンテンツをコピー", "Copy content"), () => {
        const content = col.querySelector<HTMLElement>(`.${docClass} [data-island], .vp-sheet-body [data-island]`)
          ?? col.querySelector<HTMLElement>(`.${docClass}, .vp-sheet-body`);
        if (content) void copy(content.innerText, label("コンテンツをコピーしました。", "Content copied."));
      });
    }
    action("link", label("リンクをコピー", "Copy link"), () => {
      void copy(hrefFor(col), label("リンクをコピーしました。", "Link copied."));
    });
    menu.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menu.open) {
        menu.open = false;
        summary.focus();
      }
    });
    mount.append(menu);
    return menu;
  };

  // trailing room so even the last column can be brought to
  // the left edge from the breadcrumbs
  const spacer = document.createElement("div");
  spacer.className = "plggmatic-doc-strip-room";
  spacer.setAttribute("aria-hidden", "true");
  const sync = () => {
    spacer.style.width = "0px";
    const open = columns();
    const crumbs: HTMLLIElement[] = [];

    for (const [index, col] of open.entries()) {
      const heading = col.querySelector<HTMLElement>(`:scope > .${shellHeadClass}`);
      if (!heading) continue;
      const title = heading.firstElementChild?.textContent?.trim() || hrefFor(col);
      const freeContent = col.classList.contains("vp-content") && col.querySelector(".vp-main");
      if (freeContent) col.classList.add("plggmatic-doc-free-column");
      const mount = freeContent ? col : heading;
      const menu = mount.querySelector<HTMLDetailsElement>(`:scope > .${actionsClass}`)
        ?? addActions(col, mount);
      menu.querySelector("summary")?.setAttribute("aria-label", label(`${title}の操作`, `Actions for ${title}`));
      const hide = menu.querySelector<HTMLButtonElement>("[data-hide-column]");
      if (hide) hide.hidden = !col.querySelector(`.${foldClass}`);

      if (hrefFor(col) === home.href && open.length === 1) continue;
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = title;
      if (index === open.length - 1) button.setAttribute("aria-current", "page");
      button.addEventListener("click", () => {
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
        const inset = parseFloat(getComputedStyle(strip).scrollPaddingLeft) || 0;
        const target = strip.scrollLeft + col.getBoundingClientRect().left - strip.getBoundingClientRect().left - inset;
        const room = strip.scrollWidth - strip.clientWidth - spacer.offsetWidth;
        spacer.style.width = `${Math.max(0, target - room)}px`;
        if (!spacer.isConnected) strip.append(spacer);
        strip.scrollTo({ left: target, behavior: motion });
      });
      item.append(button);
      crumbs.push(item);
    }
    divider.hidden = crumbs.length === 0;
    path.replaceChildren(...crumbs);
    trail.scrollLeft = trail.scrollWidth;
  };

  document.addEventListener("click", (event) => closeMenus(event.target));
  document.addEventListener("plgg:columns", sync);
  const changes = new MutationObserver((records) => {
    if (records.some((record) => record.target instanceof Element && record.target.matches(`.${shellHeadClass} > span`))) sync();
  });
  changes.observe(strip, { childList: true, subtree: true });
  sync();
};
