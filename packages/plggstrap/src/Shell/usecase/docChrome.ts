import {
  motionVar,
  fadeTransition,
} from "plggstrap/Style/model/motion";
import { type SoftStr } from "plgg";
import {
  directAttr,
  nativePaneAttr,
  nativeReaderAttr,
  legacyPaneChildAttr,
  paneDrawerAttr,
  docClass,
  foldClass,
  leavingAttr,
  shellHeadClass,
  shellMinAttr,
} from "plggstrap/Meta/model/classHooks";
import {
  stripAttr,
  columnAttr,
  embeddedAttr,
} from "plggstrap/Navigate/model/marker";
import { type Theme } from "plggstrap/Style/model/theme";
import {
  type ShareStep,
  shareOptions,
} from "plggstrap/Style/usecase/shareCss";

/**
 * The document chrome: the standard way a site of
 * documents frames its shell. A hamburger in the header
 * shows and hides the sidebar (hidden is no sidebar at
 * all, and the columns take the whole width, sliding as
 * it moves); the header carries breadcrumbs of the open
 * pages, each scrolling its column to the left edge; the
 * header's right end holds the language and theme controls;
 * every open column gets a three-dot menu (close the
 * column, copy its content, copy its link); a lone page
 * with the sidebar shut is centred at the prose measure.
 *
 * Two halves, like every plggstrap part:
 * {@link docChromeCss} (the look, keyed to the shell's own
 * hooks) and {@link docChromeInitScript} (the behaviour,
 * an inline script that dresses the shell once it is on
 * the page). A host that renders the shell includes both;
 * plggpress does, so every plggpress site has it.
 */
export const docChromeClass = (
  theme: Theme,
): SoftStr => `${theme.prefix}-doc-chrome`;

type ChromeConfig = Readonly<{
  p: string;
  strip: string;
  column: string;
  leaving: string;
  min: string;
  head: string;
  fold: string;
  doc: string;
  closeButton: boolean;
  direct: string;
  native: string;
  reader: string;
  legacySite: string;
  paneDrawer: string;
  scopedSidebar: boolean;
}>;

/**
 * The chrome's options. `closeButton` puts a close icon
 * beside each column's three-dot menu, from the second
 * column on — the column's commonest action one press
 * away. It is the standard; a site may turn it off and
 * keep closing in the menu alone.
 */
export type DocChromeOptions = Readonly<{
  closeButton: boolean;
  scopedSidebar?: boolean;
}>;

/** The standard chrome: the close icon is shown. */
export const defaultDocChromeOptions: DocChromeOptions =
  { closeButton: true };

const configOf = (
  options: DocChromeOptions,
  theme: Theme,
): ChromeConfig => ({
  p: theme.prefix,
  strip: stripAttr,
  column: columnAttr,
  leaving: leavingAttr,
  min: shellMinAttr,
  head: shellHeadClass,
  fold: foldClass,
  doc: docClass,
  closeButton: options.closeButton,
  direct: directAttr,
  native: nativePaneAttr,
  reader: nativeReaderAttr,
  legacySite: legacyPaneChildAttr,
  paneDrawer: paneDrawerAttr,
  scopedSidebar: options.scopedSidebar ?? false,
});

/**
 * The chrome's behaviour. Self-contained on purpose: it is
 * serialised into an inline script, so it reads nothing
 * from its module scope — every name arrives in `c`.
 */
type DressedChrome = Readonly<{
  update: () => void;
  dispose: () => void;
  dismiss: (target: Node | null) => void;
}>;

const dress = (
  c: ChromeConfig,
  strip: HTMLElement,
  sidebarId: string,
): DressedChrome | undefined => {
  const p = c.p;
  const chrome = p + "-doc-chrome";
  const actionsClass = p + "-doc-actions";
  const shell = strip.closest<HTMLElement>(
    "." + p + "-shell",
  );
  const bar = shell
    ? shell.querySelector<HTMLElement>(
        "." + p + "-shell-bar",
      )
    : null;
  const home = bar
    ? bar.querySelector<HTMLAnchorElement>(
        "." + p + "-shell-bar-brand",
      )
    : null;
  if (
    !shell ||
    !bar ||
    !home ||
    shell.classList.contains(chrome)
  )
    return undefined;

  const native = shell.hasAttribute(c.native);
  const minRoot =
    c.scopedSidebar || native
      ? shell
      : document.documentElement;
  const cleanup: Array<() => void> = [];
  const english =
    (
      shell.lang || document.documentElement.lang
    ).split("-")[0] === "en";
  const label = (
    ja: string,
    en: string,
  ): string => (english ? en : ja);
  const icons: Readonly<Record<string, string>> =
    {
      more: "M4 8h.01M8 8h.01M12 8h.01",
      close: "M4.5 4.5l7 7M11.5 4.5l-7 7",
      copy: "M5.5 5.5h7v8h-7zM10.5 3.5h-7v8",
      link: "M6.75 9.25l2.5-2.5m-4 4-.75.75a2.12 2.12 0 0 1-3-3l2-2a2.12 2.12 0 0 1 3 0m3 3a2.12 2.12 0 0 0 3 0l2-2a2.12 2.12 0 0 0-3-3l-.75.75",
    };
  const icon = (name: string): SVGSVGElement => {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(
      ns,
      "svg",
    );
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute(
      "stroke-width",
      name === "more" ? "2.5" : "1.25",
    );
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    const path = document.createElementNS(
      ns,
      "path",
    );
    path.setAttribute("d", icons[name] ?? "");
    svg.append(path);
    return svg;
  };

  // the hamburger and the header's controls
  const drawerLabel = bar.querySelector(
    "." + p + "-shell-menu-btn",
  );
  const drawer =
    shell.querySelector<HTMLInputElement>(
      "." + p + "-shell-menu",
    );
  const sidebar =
    shell.querySelector<HTMLElement>(
      "." + p + "-shell-side",
    );
  const fold = sidebar
    ? sidebar.querySelector<HTMLButtonElement>(
        "." + p + "-shell-fold",
      )
    : null;
  const desktop = window.matchMedia(
    "(min-width: 1024px)",
  );
  const onWide = (): boolean =>
    !shell.hasAttribute(c.paneDrawer) &&
    (native
      ? shell.clientWidth >= 1024
      : desktop.matches);
  if (drawerLabel && drawer && sidebar && fold) {
    const toggle =
      document.createElement("button");
    toggle.type = "button";
    toggle.className = p + "-sidebar-toggle";
    if (!sidebar.id) sidebar.id = sidebarId;
    toggle.setAttribute(
      "aria-controls",
      sidebar.id,
    );
    const bars = document.createElement("span");
    bars.setAttribute("aria-hidden", "true");
    toggle.append(bars);
    const controls =
      document.createElement("div");
    controls.className = p + "-sidebar-controls";
    controls.setAttribute("role", "group");
    controls.setAttribute(
      "aria-label",
      label("表示設定", "Display settings"),
    );
    bar.append(controls);
    drawerLabel.replaceWith(toggle);
    for (const selector of [
      "." + p + "-chrome-links",
      "." + p + "-theme-toggle",
      "." + p + "-lang",
    ]) {
      const control = bar.querySelector(selector);
      if (control) controls.append(control);
    }
    const language =
      controls.querySelector<HTMLDetailsElement>(
        "." + p + "-lang",
      );
    if (language)
      language.setAttribute("data-opens", "down");
    const sync = (): void => {
      const expanded = onWide()
        ? !minRoot.hasAttribute(c.min)
        : drawer.checked;
      if (!expanded && language)
        language.open = false;
      toggle.setAttribute(
        "aria-expanded",
        String(expanded),
      );
      toggle.setAttribute(
        "aria-label",
        expanded
          ? label(
              "サイドバーを閉じる",
              "Close sidebar",
            )
          : label(
              "サイドバーを開く",
              "Open sidebar",
            ),
      );
    };
    const toggleSidebar = (): void => {
      if (onWide()) fold.click();
      else drawer.click();
      sync();
    };
    toggle.addEventListener(
      "click",
      toggleSidebar,
    );
    drawer.addEventListener("change", sync);
    const sidebarObserver = new MutationObserver(
      sync,
    );
    sidebarObserver.observe(minRoot, {
      attributes: true,
      attributeFilter: [c.min, c.paneDrawer],
    });
    if (minRoot !== shell)
      sidebarObserver.observe(shell, {
        attributes: true,
        attributeFilter: [c.paneDrawer],
      });
    const sidebarResize =
      native &&
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(sync)
        : undefined;
    sidebarResize?.observe(shell);
    desktop.addEventListener("change", sync);
    cleanup.push(() => {
      sidebarObserver.disconnect();
      sidebarResize?.disconnect();
      desktop.removeEventListener("change", sync);
      drawer.removeEventListener("change", sync);
      toggle.removeEventListener(
        "click",
        toggleSidebar,
      );
      toggle.replaceWith(drawerLabel);
      while (controls.firstChild)
        bar.appendChild(controls.firstChild);
      controls.remove();
    });
    sync();
  }

  // the header names the site, as the sidebar does: a
  // page that put its own title there gives it back
  const mark = sidebar
    ? sidebar.querySelector(
        "." + p + "-shell-brand",
      )
    : null;
  const siteName =
    mark && mark.textContent
      ? mark.textContent.trim()
      : "";
  if (siteName !== "")
    home.replaceChildren(siteName);

  // breadcrumbs and the polite status line
  const trail = document.createElement("nav");
  trail.className = p + "-doc-trail";
  trail.setAttribute(
    "aria-label",
    label("パンくずリスト", "Breadcrumbs"),
  );
  const path = document.createElement("ol");
  trail.append(path);
  const divider = document.createElement("span");
  divider.className = p + "-doc-trail-divider";
  divider.setAttribute("aria-hidden", "true");
  divider.textContent = "›";
  home.after(divider, trail);
  // the copyright is the layout's, not each page's: one
  // line at the foot of the sidebar
  const pageFoot =
    shell.querySelector<HTMLElement>(
      "." + p + "-doc-foot",
    );
  const footText =
    pageFoot && pageFoot.textContent
      ? pageFoot.textContent.trim()
      : "";
  if (footText !== "") {
    const foot = document.createElement("footer");
    foot.className = p + "-doc-shell-foot";
    foot.textContent = footText;
    if (sidebar) sidebar.append(foot);
    else strip.after(foot);
    cleanup.push(() => foot.remove());
  }
  const status = document.createElement("p");
  status.className = p + "-doc-status";
  status.setAttribute("role", "status");
  shell.append(status);
  shell.classList.add(chrome);

  let statusTimer = 0;
  const announce = (message: string): void => {
    window.clearTimeout(statusTimer);
    if (!shell.isConnected) return;
    status.textContent = message;
    statusTimer = window.setTimeout(() => {
      status.textContent = "";
    }, 2600);
  };
  const hrefFor = (col: HTMLElement): string => {
    const route =
      col.getAttribute(c.column) ?? "/";
    return new URL(
      route.startsWith("/")
        ? route.slice(1)
        : route,
      home.href,
    ).href;
  };
  // a column inside a hidden part of the strip (an app
  // that keeps other views parked there) is not on the
  // page, so it is not a crumb
  const columns = (): HTMLElement[] =>
    Array.from(
      strip.querySelectorAll<HTMLElement>(
        "[" +
          c.column +
          "]:not([" +
          c.leaving +
          "])",
      ),
    ).filter(
      (col) =>
        col.closest("[hidden]") === null &&
        col.closest("[" + c.strip + "]") ===
          strip,
    );
  // the clipboard API needs a secure page; a plain-http
  // page (a dev server on a LAN name) falls back to the
  // older copy command through a hidden field
  const copyByCommand = (
    value: string,
  ): boolean => {
    const field =
      document.createElement("textarea");
    field.value = value;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    field.select();
    const copied = document.execCommand("copy");
    field.remove();
    return copied;
  };
  const copy = (
    value: string,
    done: string,
  ): void => {
    const fail = (): void =>
      announce(
        label(
          "クリップボードにコピーできませんでした。",
          "Could not copy to the clipboard.",
        ),
      );
    const fallback = (): void =>
      copyByCommand(value)
        ? announce(done)
        : fail();
    if (
      !navigator.clipboard ||
      !window.isSecureContext
    ) {
      fallback();
      return;
    }
    navigator.clipboard
      .writeText(value)
      .then(() => announce(done), fallback);
  };

  // a page's content as Markdown: what an agent or an
  // editor wants when it takes the page, not its screen
  // text. Live examples and controls are left out.
  const markdownOf = (root: Element): string => {
    const skip = (el: Element): boolean =>
      el.matches(
        "button,svg,script,style,template,input,select,textarea,[aria-hidden='true'],[hidden],." +
          p +
          "-example,." +
          p +
          "-docpager,." +
          c.doc +
          "-code-copy",
      );
    const inline = (node: Node): string => {
      if (node.nodeType === Node.TEXT_NODE)
        return (node.textContent ?? "").replace(
          /\s+/g,
          " ",
        );
      if (
        !(node instanceof Element) ||
        skip(node)
      )
        return "";
      const inner = Array.from(node.childNodes)
        .map(inline)
        .join("");
      const tag = node.tagName.toLowerCase();
      if (tag === "code")
        return "`" + inner + "`";
      if (tag === "strong" || tag === "b")
        return inner.trim() === ""
          ? ""
          : "**" + inner + "**";
      if (tag === "em" || tag === "i")
        return inner.trim() === ""
          ? ""
          : "*" + inner + "*";
      if (tag === "br") return "  \n";
      if (tag === "img")
        return (
          "![" +
          (node.getAttribute("alt") ?? "") +
          "](" +
          (node instanceof HTMLImageElement
            ? node.src
            : "") +
          ")"
        );
      if (
        tag === "a" &&
        node instanceof HTMLAnchorElement
      ) {
        const text = inner.trim();
        const href = node.href;
        return text === "" || href === ""
          ? text
          : node.classList.contains(
                p + "-heading-anchor",
              )
            ? text
            : "[" + text + "](" + href + ")";
      }
      return inner;
    };
    const block = (
      node: Node,
      depth: number,
    ): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = inline(node).trim();
        return text === "" ? "" : text + "\n\n";
      }
      if (
        !(node instanceof Element) ||
        skip(node)
      )
        return "";
      const tag = node.tagName.toLowerCase();
      const heading = /^h([1-6])$/.exec(tag);
      if (heading)
        return (
          "#".repeat(Number(heading[1])) +
          " " +
          inline(node).trim() +
          "\n\n"
        );
      if (tag === "p") {
        const text = inline(node).trim();
        return text === "" ? "" : text + "\n\n";
      }
      if (tag === "pre") {
        const code = node.querySelector("code");
        const lang = code
          ? (/language-([\w-]+)/.exec(
              code.className,
            )?.[1] ?? "")
          : "";
        const body =
          (code ?? node).textContent ?? "";
        return (
          "```" +
          lang +
          "\n" +
          body.replace(/\n$/, "") +
          "\n```\n\n"
        );
      }
      if (tag === "ul" || tag === "ol") {
        const items = Array.from(
          node.children,
        ).filter(
          (li) =>
            li.tagName.toLowerCase() === "li",
        );
        return (
          items
            .map((li, i) => {
              const mark =
                tag === "ol"
                  ? String(i + 1) + ". "
                  : "- ";
              const own = Array.from(
                li.childNodes,
              )
                .filter(
                  (n) =>
                    !(
                      n instanceof Element &&
                      /^(ul|ol)$/i.test(n.tagName)
                    ),
                )
                .map(inline)
                .join("")
                .trim();
              const nested = Array.from(
                li.children,
              )
                .filter((n) =>
                  /^(ul|ol)$/i.test(n.tagName),
                )
                .map((n) => block(n, depth + 1))
                .join("");
              return (
                "  ".repeat(depth) +
                mark +
                own +
                "\n" +
                nested.replace(/\n\n$/, "\n")
              );
            })
            .join("") + (depth === 0 ? "\n" : "")
        );
      }
      if (tag === "blockquote")
        return (
          Array.from(node.childNodes)
            .map((n) => block(n, depth))
            .join("")
            .trim()
            .split("\n")
            .map((line) => "> " + line)
            .join("\n") + "\n\n"
        );
      if (tag === "hr") return "---\n\n";
      if (tag === "table") {
        const rows = Array.from(
          node.querySelectorAll("tr"),
        ).map(
          (tr) =>
            "| " +
            Array.from(tr.children)
              .map((cell) =>
                inline(cell)
                  .trim()
                  .replace(/\|/g, "\\|"),
              )
              .join(" | ") +
            " |",
        );
        if (rows.length === 0) return "";
        const width =
          node.querySelector("tr")?.children
            .length ?? 1;
        return (
          [
            rows[0],
            "|" + " --- |".repeat(width),
            ...rows.slice(1),
          ].join("\n") + "\n\n"
        );
      }
      return Array.from(node.childNodes)
        .map((n) => block(n, depth))
        .join("");
    };
    return (
      block(root, 0)
        .replace(/\n{3,}/g, "\n\n")
        .trim() + "\n"
    );
  };

  // the three-dot menu of a column
  const addActions = (
    col: HTMLElement,
    mount: HTMLElement,
  ): HTMLDetailsElement => {
    const menu =
      document.createElement("details");
    menu.className = actionsClass;
    const summary =
      document.createElement("summary");
    summary.append(icon("more"));
    menu.append(summary);
    const items = document.createElement("div");
    menu.append(items);
    const action = (
      name: string,
      text: string,
      run: () => void,
    ): HTMLButtonElement => {
      const button =
        document.createElement("button");
      button.type = "button";
      button.append(icon(name), text);
      button.addEventListener("click", () => {
        menu.open = false;
        summary.focus();
        run();
      });
      items.append(button);
      return button;
    };
    const close = action(
      "close",
      label("この列を閉じる", "Close column"),
      () => {
        if (
          document.documentElement.hasAttribute(
            c.reader,
          )
        ) {
          document.dispatchEvent(
            new CustomEvent("plgg:close-column", {
              detail: col,
            }),
          );
          return;
        }
        const folder =
          col.querySelector<HTMLButtonElement>(
            "." + c.fold,
          );
        if (folder) folder.click();
        else {
          // a column in the middle: drop it from the
          // address and let the strip follow, as Back does
          const at = columns().indexOf(col);
          const params = new URLSearchParams(
            window.location.search,
          );
          const rest = (params.get("c") ?? "")
            .split(",")
            .filter((entry) => entry !== "");
          if (at > 0 && at - 1 < rest.length) {
            rest.splice(at - 1, 1);
            if (rest.length === 0)
              params.delete("c");
            else params.set("c", rest.join(","));
            const query = params.toString();
            window.history.pushState(
              null,
              "",
              window.location.pathname +
                (query === ""
                  ? ""
                  : "?" +
                    query
                      .replace(/%2F/gi, "/")
                      .replace(/%2C/gi, ",")),
            );
            window.dispatchEvent(
              new PopStateEvent("popstate"),
            );
          }
        }
        const last = columns().pop();
        const next = last
          ? last.querySelector<HTMLElement>(
              "." + actionsClass + " summary",
            )
          : null;
        if (next) next.focus();
      },
    );
    close.setAttribute("data-close-column", "");
    if (
      col.querySelector("." + p + "-site-main")
    ) {
      action(
        "copy",
        label(
          "コンテンツをコピー",
          "Copy content",
        ),
        () => {
          const content =
            col.querySelector<HTMLElement>(
              "." + c.doc,
            );
          if (content)
            copy(
              markdownOf(content),
              label(
                "コンテンツをコピーしました。",
                "Content copied.",
              ),
            );
        },
      );
    }
    action(
      "link",
      label("リンクをコピー", "Copy link"),
      () =>
        copy(
          hrefFor(col),
          label(
            "リンクをコピーしました。",
            "Link copied.",
          ),
        ),
    );
    menu.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menu.open) {
        menu.open = false;
        summary.focus();
      }
    });
    mount.append(menu);
    if (c.closeButton) {
      // the menu's own close, one press away beside it
      const quick =
        document.createElement("button");
      quick.type = "button";
      quick.className = p + "-doc-close";
      quick.setAttribute(
        "data-close-column-quick",
        "",
      );
      quick.setAttribute(
        "aria-label",
        label("この列を閉じる", "Close column"),
      );
      quick.append(icon("close"));
      quick.addEventListener("click", () =>
        close.click(),
      );
      mount.append(quick);
    }
    return menu;
  };

  // trailing room, so even the last column can be brought
  // to the left edge from the breadcrumbs
  const room = document.createElement("div");
  room.className = p + "-doc-strip-room";
  room.setAttribute("aria-hidden", "true");
  const bring = (col: HTMLElement): void => {
    const motion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches
      ? "auto"
      : "smooth";
    const inset =
      parseFloat(
        getComputedStyle(strip).scrollPaddingLeft,
      ) || 0;
    const target =
      strip.scrollLeft +
      col.getBoundingClientRect().left -
      strip.getBoundingClientRect().left -
      inset;
    const reach =
      strip.scrollWidth -
      strip.clientWidth -
      room.offsetWidth;
    // the room only grows while a glide may be under way;
    // it is let go when the open columns change
    room.style.width =
      String(
        Math.max(
          room.offsetWidth,
          target - reach,
          0,
        ),
      ) + "px";
    if (!room.isConnected) strip.append(room);
    strip.scrollTo({
      left: target,
      behavior: motion,
    });
  };

  let shownColumns = 0;
  let openKey = "";
  const sync = (): void => {
    const open = columns();
    const key = open.map(hrefFor).join(" ");
    if (key !== openKey) {
      room.style.width = "0px";
      openKey = key;
    }
    const crumbs: HTMLLIElement[] = [];
    open.forEach((col, index) => {
      const heading =
        col.querySelector<HTMLElement>(
          ":scope > ." + c.head,
        );
      if (!heading) return;
      const first = heading.firstElementChild;
      const title =
        (first && first.textContent
          ? first.textContent.trim()
          : "") || hrefFor(col);
      const free =
        col.classList.contains(
          p + "-shell-page",
        ) &&
        col.querySelector(
          "." + p + "-site-main",
        ) !== null;
      if (free && !native)
        col.classList.add(p + "-doc-free-column");
      // in a page column the menu rides in the scrolling
      // content beside the title, not pinned over it
      const main = col.querySelector<HTMLElement>(
        "." + p + "-site-main ." + c.doc,
      );
      const mount =
        free && main && !native ? main : heading;
      const menu =
        mount.querySelector<HTMLDetailsElement>(
          ":scope > ." + actionsClass,
        ) ?? addActions(col, mount);
      const summary =
        menu.querySelector("summary");
      if (summary)
        summary.setAttribute(
          "aria-label",
          label(
            `「${title}」の操作`,
            "Actions for " + title,
          ),
        );
      const close =
        menu.querySelector<HTMLButtonElement>(
          "[data-close-column]",
        );
      const enhanced =
        document.documentElement.hasAttribute(
          c.reader,
        );
      const canClose = enhanced
        ? document.querySelectorAll(
            "[" +
              c.column +
              "]:not([" +
              c.leaving +
              "])",
          ).length > 1 ||
          document.documentElement.hasAttribute(
            c.legacySite,
          )
        : !(
            index === 0 &&
            !col.querySelector("." + c.fold)
          );
      // with the quick close beside the menu, the
      // menu does not repeat it
      if (close)
        close.hidden =
          !canClose || Boolean(c.closeButton);
      const quick =
        mount.querySelector<HTMLButtonElement>(
          ":scope > [data-close-column-quick]",
        );
      if (quick) quick.hidden = !canClose;
      if (open.length < 2) return;
      if (hrefFor(col) === home.href) return;
      const item = document.createElement("li");
      const button =
        document.createElement("button");
      button.type = "button";
      button.textContent = title;
      if (index === open.length - 1)
        button.setAttribute(
          "aria-current",
          "page",
        );
      button.addEventListener("click", () =>
        bring(col),
      );
      item.append(button);
      crumbs.push(item);
    });
    // a third column takes the sidebar's room: shut it as
    // the third opens (wide screens only; the reader can
    // open it again)
    if (
      open.length >= 3 &&
      shownColumns < 3 &&
      fold &&
      onWide() &&
      !minRoot.hasAttribute(c.min)
    )
      fold.click();
    shownColumns = open.length;
    // the sidebar marks the page the strip starts from,
    // not whichever column opened last
    const first = open[0];
    if (sidebar && first) {
      // the page's site counts as well as its path: a
      // partner's home is "/" too, and is not this page
      const firstUrl = new URL(hrefFor(first));
      const route = firstUrl.pathname;
      for (const a of sidebar.querySelectorAll<HTMLAnchorElement>(
        "." + p + "-nav a[href]",
      )) {
        if (
          a.origin === firstUrl.origin &&
          a.pathname === route &&
          !a.matches("." + p + "-shell-brand")
        )
          a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
      }
      // the disclosures holding the page open
      const current = sidebar.querySelector(
        "." + p + "-nav a[aria-current='page']",
      );
      let group = current
        ? current.closest(
            "." + p + "-nav-subgroup",
          )
        : null;
      while (group) {
        if (group instanceof HTMLDetailsElement)
          group.open = true;
        group = group.parentElement
          ? group.parentElement.closest(
              "." + p + "-nav-subgroup",
            )
          : null;
      }
    }
    divider.hidden = crumbs.length === 0;
    path.replaceChildren(...crumbs);
    trail.scrollLeft = trail.scrollWidth;
  };

  // a link to a heading on the same page glides there
  // inside its own column, and the address takes the
  // heading, as a jump would
  const onFragment = (
    event: MouseEvent,
  ): void => {
    const target = event.target;
    if (
      !(target instanceof Element) ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const link = target.closest("a");
    if (
      !(link instanceof HTMLAnchorElement) ||
      link.hasAttribute(c.direct) ||
      link.origin !== location.origin
    )
      return;
    const hash = link.hash;
    const owner = link.closest<HTMLElement>(
      "[" + c.column + "]",
    );
    const here =
      link.pathname ===
        window.location.pathname ||
      (owner !== null &&
        new URL(hrefFor(owner)).pathname ===
          link.pathname);
    if (hash === "" || !here) return;
    const col = owner ?? shell;
    // Fragments arrive from links and can have malformed escapes.
    let fragment: string;
    try {
      fragment = decodeURIComponent(
        hash.slice(1),
      );
    } catch {
      return;
    }
    const heading = col.querySelector(
      "#" + CSS.escape(fragment),
    );
    if (!heading) return;
    event.preventDefault();
    heading.scrollIntoView({
      behavior: window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches
        ? "auto"
        : "smooth",
      block: "start",
    });
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname +
        window.location.search +
        hash,
    );
  };
  shell.addEventListener("click", onFragment);
  const dismiss = (target: Node | null): void => {
    for (const open of shell.querySelectorAll<HTMLDetailsElement>(
      "." +
        p +
        "-lang[open],." +
        actionsClass +
        "[open]",
    )) {
      if (!target || !open.contains(target))
        open.open = false;
    }
  };
  const changes = new MutationObserver(
    (records) => {
      if (
        records.some(
          (record) =>
            record.target instanceof Element &&
            record.target.matches(
              "." + c.head + " span",
            ),
        )
      )
        sync();
    },
  );
  changes.observe(strip, {
    childList: true,
    subtree: true,
  });
  sync();
  let readyFrame = window.requestAnimationFrame(
    () => {
      readyFrame = window.requestAnimationFrame(
        () =>
          shell.classList.add(
            p + "-doc-chrome-ready",
          ),
      );
    },
  );
  return {
    update: sync,
    dismiss,
    dispose: () => {
      window.cancelAnimationFrame(readyFrame);
      window.clearTimeout(statusTimer);
      changes.disconnect();
      shell.removeEventListener(
        "click",
        onFragment,
      );
      cleanup.forEach((dispose) => dispose());
      shell.classList.remove(
        chrome,
        p + "-doc-chrome-ready",
      );
      for (const item of strip.querySelectorAll(
        "." +
          actionsClass +
          ",." +
          p +
          "-doc-close",
      ))
        item.remove();
      for (const col of columns())
        col.classList.remove(
          p + "-doc-free-column",
        );
      status.remove();
      divider.remove();
      trail.remove();
      room.remove();
    },
  };
};

const documentChrome = (
  c: ChromeConfig,
  dress: (
    c: ChromeConfig,
    strip: HTMLElement,
    id: string,
  ) => DressedChrome | undefined,
): void => {
  const mounted = new Map<
    HTMLElement,
    DressedChrome
  >();
  let index = 0;
  try {
    CSS.registerProperty({
      name: "--" + c.p + "-share-inset",
      syntax: "<length>",
      inherits: true,
      initialValue: "0px",
    });
  } catch {
    // Some browsers do not register animatable custom properties.
  }
  const sync = (): void => {
    for (const [strip, state] of mounted) {
      if (strip.isConnected) continue;
      state.dispose();
      mounted.delete(strip);
    }
    for (const strip of document.querySelectorAll<HTMLElement>(
      "[" + c.strip + "]",
    )) {
      if (mounted.has(strip)) continue;
      const state = dress(
        c,
        strip,
        c.p + "-doc-sidebar-" + String(++index),
      );
      if (state) mounted.set(strip, state);
    }
    for (const state of mounted.values())
      state.update();
  };
  const dismiss = (target: Node | null): void => {
    for (const state of mounted.values())
      state.dismiss(target);
  };
  document.addEventListener("click", (event) =>
    dismiss(
      event.target instanceof Node
        ? event.target
        : null,
    ),
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape") dismiss(null);
    },
  );
  document.addEventListener("plgg:columns", sync);
  new MutationObserver(sync).observe(
    document.body,
    { childList: true },
  );
  sync();
};

/**
 * The inline script that dresses the shell: a statement
 * for a host's own script element, placed after the
 * shell. Contains no `</script` sequence.
 */
export const docChromeInitScript = (
  theme: Theme,
  options: DocChromeOptions = defaultDocChromeOptions,
): SoftStr =>
  "(" +
  documentChrome.toString() +
  ")(" +
  JSON.stringify(configOf(options, theme)) +
  ",(" +
  dress.toString() +
  "));";

/**
 * The chrome's look, keyed to the shell's hooks. Hover and
 * selection are the soft tint; nothing inverts.
 */
export const docChromeCss = (
  theme: Theme,
): SoftStr => {
  const p = theme.prefix;
  const v = (name: string): string =>
    `var(--${p}-${name})`;
  const C = `.${p}-doc-chrome`;
  const A = `.${p}-doc-actions`;
  const X = `.${p}-doc-close`;
  const T = `.${p}-sidebar-toggle`;
  const min = `[${shellMinAttr}]`;
  const M = `:is(${min} ${C},${C}${min})`;
  const tint = (n: number): string =>
    `color-mix(in srgb,${v("text")} ${n}%,transparent)`;
  const inset = `--${p}-share-inset`;
  return [
    `${C} .${p}-shell-bar{gap:.5rem;padding-inline:.5rem;z-index:60}`,
    `html:not([${embeddedAttr}]) ${C} .${p}-shell-bar{display:flex}`,
    `${C} .${p}-shell-bar-brand{flex:none;border-radius:var(--${p}-radius);padding:.08rem .4rem;background:transparent;color:${v("text")}}`,
    // Japanese glyphs ride about .7px high in the line box,
    // above the hamburger's centre: the name is lowered to
    // meet it (text-box trimming has no ideographic edge in
    // browsers yet)
    `:lang(ja) ${C} .${p}-shell-bar-brand{position:relative;top:.06em}`,
    `${C} .${p}-shell-side :is(.${p}-shell-head,.${p}-shell-foot){display:none}`,
    `${C} .${p}-shell-side{border-right-color:transparent}`,
    `${C} .${p}-shell-bar{border-bottom-color:transparent}`,
    `${C} .${p}-col{border-right-color:transparent}`,
    // the strip lets horizontal overscroll through, so at its left edge a
    // swipe goes back as on any page
    `${C} .${p}-row{overscroll-behavior-x:auto}`,
    `.${p}-sidebar-controls{display:flex;align-items:center;gap:.2rem;flex:none;margin-inline-start:auto}`,
    `${C} .${p}-sidebar-controls :is(.${p}-theme-toggle,.${p}-lang-toggle,.${p}-chrome-links a){display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;margin:0;padding:0;border:0;border-radius:var(--${p}-radius);background:none;color:${v("text")};text-decoration:none;transition:background-color ${motionVar()("quick")} ${motionVar()("fade")}}`,
    `${C} .${p}-sidebar-controls .${p}-chrome-links{display:flex;align-items:center;gap:.2rem;margin:0}`,
    `${C} .${p}-sidebar-controls .${p}-chrome-links a svg{display:block;width:18px;height:18px}`,
    `${C} .${p}-sidebar-controls :is(.${p}-theme-toggle,.${p}-lang-toggle,.${p}-chrome-links a):is(:hover,:focus-visible){background:${tint(7)};color:${v("text")}}`,
    `@media (max-width:479px){${C} .${p}-shell-bar{gap:.25rem;padding-inline:.4rem}}`,
    `${T}{display:grid;place-items:center;flex:none;width:2rem;height:2rem;padding:0;border:0;border-radius:var(--${p}-radius);background:none;color:${v("text")};cursor:pointer}`,
    `${T}:hover{background:${tint(7)}}`,
    `${T} span,${T} span::before,${T} span::after{display:block;width:1.1rem;height:1.5px;border-radius:0;background:currentColor;transition:transform ${motionVar()("quick")} ${motionVar()("ease")},background-color ${motionVar()("quick")} ${motionVar()("fade")}}`,
    `${T} span{position:relative}`,
    `${T} span::before,${T} span::after{position:absolute;left:0;content:""}`,
    `${T} span::before{transform:translateY(-.36rem)}`,
    `${T} span::after{transform:translateY(.36rem)}`,
    `${T}[aria-expanded="true"] span{background:transparent}`,
    `${T}[aria-expanded="true"] span::before{transform:rotate(45deg)}`,
    `${T}[aria-expanded="true"] span::after{transform:rotate(-45deg)}`,
    `@media (min-width:1024px){` +
      `${C}.${p}-doc-chrome-ready{transition:${inset} ${motionVar()("arrive")} ${motionVar()("ease")}}` +
      `${C} .${p}-shell-side{overflow:hidden;transition:visibility 0s}` +
      `${C} .${p}-shell-side .${p}-shell-body{min-width:16rem}` +
      `${min} ${C},${C}${min}{${inset}:0px}` +
      `${M} .${p}-shell-side{visibility:hidden;border-right-width:0;transition:visibility 0s ${motionVar()("arrive")}}` +
      `${M} .${p}-shell-side .${p}-shell-body{display:block}` +
      `${C} .${p}-site-fill .${p}-site-main :is(.${p}-doc,.${p}-doc-foot):not(.${p}-doc *){margin-left:0;margin-right:0;max-width:38em;box-sizing:content-box;padding-inline:0}` +
      `${C}.${p}-doc-chrome-ready .${p}-site-fill .${p}-site-main :is(.${p}-doc,.${p}-doc-foot):not(.${p}-doc *){transition:margin-left ${motionVar()("arrive")} ${motionVar()("ease")}}` +
      `${M} .${p}-site-fill .${p}-site-main :is(.${p}-doc,.${p}-doc-foot):not(.${p}-doc *){margin-left:max(0px,calc((100% - 38em) / 2))}` +
      `}`,
    // an open sidebar takes its width from the room, so a
    // step's capacity needs that much more window
    ...shareOptions.steps.map(
      (step: ShareStep, i: number): string => {
        const below =
          i === 0
            ? 1
            : (shareOptions.steps[i - 1]
                ?.columns ?? 1);
        return `@media (min-width:1024px) and (min-width:${step.min}) and (max-width:calc(${step.min} + 16rem - 1px)){html:not(${min}) ${C}:not(${min}) .${p}-share{--${p}-share-n:${below}}}`;
      },
    ),
    `@media (max-width:1023px){${C} .${p}-shell-side{top:3rem;height:calc(100dvh - 3rem)}${C} .${p}-shell-backdrop{top:3rem}}`,
    `${C} [data-pane-close]{display:none}`,
    `${C} .${p}-doc-strip-room{flex:none;width:0;border:0}`,
    `${C} .${p}-doc-trail-divider{color:${v("muted")};flex:none}`,
    `${C} .${p}-doc-trail{flex:1;min-width:0;overflow:auto;scrollbar-width:none}`,
    `${C} .${p}-doc-trail ol{display:flex;align-items:center;gap:.5rem;width:max-content;list-style:none;margin:0;padding:0}`,
    `${C} .${p}-doc-trail li{display:flex;align-items:center;gap:.5rem;font-size:.875rem}`,
    `${C} .${p}-doc-trail li+li::before{content:"›";color:${v("muted")}}`,
    `${C} .${p}-doc-trail button{border:0;border-radius:var(--${p}-radius);background:none;color:inherit;font:inherit;padding:.08rem .4rem;cursor:pointer;transition:background-color ${motionVar()("quick")} ${motionVar()("fade")}}`,
    `${C} .${p}-doc-trail button:is(:hover,:focus-visible){background:${tint(7)};color:${v("text")}}`,
    `${C} .${p}-shell-bar-brand:is(:hover,:focus-visible){background:${v("text")};color:${v("surface")}}`,
    `${C} .${p}-shell-page .${p}-shell-head{position:relative;align-items:center;overflow:visible;padding:.65rem .85rem .25rem 1.25rem;height:auto;min-height:3rem;border-bottom:0;background:transparent}`,
    `${C} .${p}-shell-page .${p}-shell-head:has(details[open]){z-index:2}`,
    `${C} .${p}-shell-title{color:${v("text")};font-size:1.125rem;margin:0}`,
    `${C} .${p}-doc-free-column,${C} .${p}-doc-free-column .${p}-site-main .${docClass}{position:relative}`,
    `${C} .${p}-doc-free-column .${p}-shell-head:not(.${p}-doc *){display:none}`,
    `${C} .${p}-doc-free-column ${A}:not(.${p}-shell-head *){position:absolute;inset-block-start:3.5px;inset-inline-end:0;z-index:2}`,
    `${C} .${p}-shell-head:has(${A}) .${foldClass}{display:none}`,
    `${A}{flex:none;margin-inline-start:auto;position:relative}`,
    `${A} summary{display:grid;place-items:center;width:2rem;height:2rem;border-radius:var(--${p}-radius);list-style:none;cursor:pointer;background:transparent}`,
    `${A} summary::-webkit-details-marker{display:none}`,
    `${A} summary:is(:hover,:focus-visible),${A}[open] summary{background:color-mix(in srgb,${v("text")} 9%,${v("surface")});color:${v("text")}}`,
    `${A} svg{display:block;width:1rem;height:1rem;flex:none}`,
    `${A} summary svg{width:1.5rem;height:1.5rem}`,
    `${A} div{position:absolute;inset-inline-end:0;z-index:1;min-width:max-content;padding:.2rem;border:1px solid ${v("primary-border")};border-radius:var(--${p}-radius);background:${v("surface")};color:${v("text")};box-shadow:0 .2rem .65rem color-mix(in srgb,${v("text")} 12%,transparent)}`,
    `${A} button{display:flex;align-items:center;gap:.45rem;width:100%;border:0;border-radius:var(--${p}-radius);padding:.3rem .45rem;background:none;color:inherit;text-align:start;font:inherit;font-size:.8125rem;line-height:1.35;cursor:pointer}`,
    `${A} button[hidden]{display:none}`,
    `${X}{display:grid;place-items:center;flex:none;width:2rem;height:2rem;margin:0;padding:0;border:0;border-radius:var(--${p}-radius);background:transparent;color:${v("muted")};cursor:pointer;${fadeTransition()("background-color", "color")}}`,
    `${X}[hidden]{display:none}`,
    `${X}:is(:hover,:focus-visible){background:color-mix(in srgb,${v("text")} 9%,${v("surface")});color:${v("text")}}`,
    `${X} svg{display:block;width:1rem;height:1rem}`,
    `${C} .${p}-doc-free-column ${X}:not(.${p}-shell-head *){position:absolute;inset-block-start:3.5px;inset-inline-end:0;z-index:2}`,
    `${C} .${p}-doc-free-column ${A}:not(.${p}-shell-head *):has(~ ${X}:not([hidden])){inset-inline-end:2.1rem}`,
    `${A} button:hover{background:${tint(7)};color:${v("text")}}`,
    `@media (pointer:coarse){${T},${A} summary,${X}{width:2.75rem;height:2.75rem}${C} .${p}-doc-free-column ${A}:not(.${p}-shell-head *):has(~ ${X}:not([hidden])){inset-inline-end:2.85rem}${A} button{min-height:2.75rem}}`,
    `${C} .${p}-doc-foot{display:none}`,
    `.${p}-doc-shell-foot{flex:none;margin-top:auto;padding:.6rem 1.25rem;font-size:.75rem;line-height:1.4;color:${v("muted")};background:${v("surface")}}`,
    `.${p}-doc-status{position:fixed;inset:auto 1rem 2.5rem auto;z-index:90;margin:0;border:1px solid ${v("primary-border")};border-radius:var(--${p}-radius);padding:.55rem .85rem;background:${v("surface")};color:${v("text")}}`,
    `.${p}-doc-status:empty{display:none}`,
    `@media (prefers-reduced-motion:reduce){${C},${C} .${p}-site-main .${p}-doc,${T} span,${T} span::before,${T} span::after{transition:none}}`,
  ].join("\n");
};
