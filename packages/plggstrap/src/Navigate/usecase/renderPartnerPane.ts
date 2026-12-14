import {
  type PaneLink,
  type PaneItem,
  type PaneNode,
  type PanePage,
  type PaneSite,
  paneConstants,
} from "plggstrap/Navigate/model/PaneJson";
import { makePaneUrls } from "plggstrap/Navigate/usecase/rebasePartnerUrl";
import {
  stripAttr,
  sitePaneAttr,
  columnAttr,
  spanAttr,
} from "plggstrap/Navigate/model/marker";
import { cssPrefix } from "plggstrap/Meta/model/identity";
import {
  btnClass,
  colClass,
  directAttr,
  docClass,
  docFootClass,
  docPagerClass,
  docPagerLinkClass,
  figureBodyClass,
  figurePageClass,
  navClass,
  navFlatClass,
  navGroupClass,
  navGroupTitleClass,
  navLinkClass,
  navNumberedClass,
  navSubgroupClass,
  nativePaneAttr,
  paneActionsClass,
  paneCalloutClass,
  paneFallbackClass,
  paneHostnameClass,
  paneRouteAttr,
  paneSwitchClass,
  paneDrawerAttr,
  shellMinAttr,
  shellFoldClass,
  paneTitleClass,
  rowClass,
  shareClass,
  shellBackdropClass,
  shellBarBrandClass,
  shellBarClass,
  shellBodyClass,
  shellBrandClass,
  shellClass,
  shellHeadClass,
  shellMenuButtonClass,
  shellMenuClass,
  shellPageClass,
  shellSideClass,
  shellTitleClass,
  siteFillClass,
  siteMainClass,
  siteStripClass,
  spanTwoClass,
  themeToggleClass,
} from "plggstrap/Meta/model/classHooks";

const paneHooks = {
  prefix: cssPrefix,
  stripAttr,
  sitePaneAttr,
  columnAttr,
  spanAttr,
  directAttr,
  nativePaneAttr,
  paneRouteAttr,
  paneSwitchClass,
  paneDrawerAttr,
  shellMinAttr,
  shellFoldClass,
  btnClass,
  colClass,
  docClass,
  docFootClass,
  docPagerClass,
  docPagerLinkClass,
  figureBodyClass,
  figurePageClass,
  paneActionsClass,
  paneCalloutClass,
  paneFallbackClass,
  paneHostnameClass,
  paneTitleClass,
  rowClass,
  shareClass,
  shellBackdropClass,
  shellBarBrandClass,
  shellBarClass,
  shellBodyClass,
  shellBrandClass,
  shellClass,
  shellHeadClass,
  shellMenuButtonClass,
  shellMenuClass,
  shellPageClass,
  shellSideClass,
  shellTitleClass,
  siteFillClass,
  siteMainClass,
  siteStripClass,
  spanTwoClass,
  themeToggleClass,
  sidebar: {
    nav: navClass,
    flat: navFlatClass,
    group: navGroupClass,
    groupTitle: navGroupTitleClass,
    link: navLinkClass,
    numbered: navNumberedClass,
    subgroup: navSubgroupClass,
  },
};
type PaneHooks = Readonly<typeof paneHooks>;

export const paneKeepClasses: ReadonlyArray<string> =
  [
    paneHooks.btnClass,
    paneHooks.colClass,
    paneHooks.docClass,
    paneHooks.docFootClass,
    paneHooks.docPagerClass,
    paneHooks.docPagerLinkClass,
    paneHooks.figureBodyClass,
    paneHooks.figurePageClass,
    paneHooks.paneActionsClass,
    paneHooks.paneCalloutClass,
    paneHooks.paneFallbackClass,
    paneHooks.paneHostnameClass,
    paneHooks.paneTitleClass,
    paneHooks.paneSwitchClass,
    paneHooks.shellFoldClass,
    paneHooks.rowClass,
    paneHooks.shareClass,
    paneHooks.shellBackdropClass,
    paneHooks.shellBarBrandClass,
    paneHooks.shellBarClass,
    paneHooks.shellBodyClass,
    paneHooks.shellBrandClass,
    paneHooks.shellClass,
    paneHooks.shellHeadClass,
    paneHooks.shellMenuButtonClass,
    paneHooks.shellMenuClass,
    paneHooks.shellPageClass,
    paneHooks.shellSideClass,
    paneHooks.shellTitleClass,
    paneHooks.siteFillClass,
    paneHooks.siteMainClass,
    paneHooks.siteStripClass,
    paneHooks.spanTwoClass,
    paneHooks.themeToggleClass,
    ...Object.values(paneHooks.sidebar),
    ...paneConstants.syntaxKinds.map(
      (token) => "tok-" + token,
    ),
    ...paneConstants.tones.map(
      (tone) =>
        paneHooks.paneCalloutClass + "-" + tone,
    ),
  ];

type PartnerShell = Readonly<{
  shell: HTMLElement;
  strip: HTMLElement;
  sidebar: HTMLElement;
  languageMenu: HTMLElement;
  drawer: HTMLInputElement;
  site?: PaneSite;
  origin: string;
}>;

type PaneEntry = Readonly<{
  href: string;
  span?: string;
  close: (node: HTMLElement) => void;
}>;

type ArticleContext = Readonly<{
  page: URL;
  headings: Map<string, HTMLElement>;
}>;

export const makePartnerPaneRenderer = (
  doc: Document,
  hook: PaneHooks,
  constants: typeof paneConstants,
  urls: ReturnType<typeof makePaneUrls>,
  partners: ReadonlyArray<string>,
  hostOrigin: string,
) => {
  // Drawer IDs identify host controls across independently created shells.
  let ids = 0;
  const themes = new WeakMap<
    HTMLElement,
    PartnerShell
  >();
  const node = <
    Tag extends keyof HTMLElementTagNameMap,
  >(
    tag: Tag,
    classes: string,
    text?: string,
  ): HTMLElementTagNameMap[Tag] => {
    const element = doc.createElement(tag);
    if (classes)
      element.setAttribute("class", classes);
    if (text !== undefined)
      element.textContent = text;
    return element;
  };
  const append = (
    parent: HTMLElement,
    ...children: ReadonlyArray<Node>
  ): void =>
    children.forEach((child) =>
      parent.appendChild(child),
    );
  const english = (lang: string): boolean =>
    lang.toLowerCase().split("-")[0] === "en";
  const anchor = (
    target: URL,
    mode: "doc" | "link",
    classes: string,
  ): HTMLAnchorElement => {
    const result = node("a", classes);
    result.setAttribute("href", target.href);
    result.setAttribute(
      "rel",
      "noopener noreferrer",
    );
    if (
      mode === "link" ||
      target.origin === hostOrigin ||
      !urls.pageLocation(partners, target.href)
    )
      result.setAttribute(hook.directAttr, "");
    else
      result.setAttribute(hook.paneRouteAttr, "");
    return result;
  };
  const href = (page: string, raw: string) =>
    urls.rebase(page, partners, raw);
  const link = (
    page: string,
    item: PaneLink,
    classes: string,
  ): HTMLElement => {
    const target = href(page, item.href);
    const result = target
      ? anchor(target, item.kind, classes)
      : node("span", classes);
    result.textContent = item.text;
    return result;
  };
  const original = (
    target: URL,
    lang: string,
  ): HTMLElement => {
    const result = anchor(target, "link", "");
    result.textContent = english(lang)
      ? "Open the original page"
      : "元のページを開く";
    return result;
  };
  const renderNode = (
    context: ArticleContext,
    lang: string,
    value: PaneNode,
  ): Node => {
    switch (value.tag) {
      case "text":
        return doc.createTextNode(value.value);
      case "br":
      case "hr":
        return node(value.tag, "");
      case "group": {
        const group = node(value.element, "");
        if (
          value.anchor !== undefined &&
          !context.headings.has(value.anchor)
        )
          context.headings.set(
            value.anchor,
            group,
          );
        if (value.token)
          group.setAttribute(
            "class",
            "tok-" + value.token,
          );
        if (value.tone)
          group.setAttribute(
            "class",
            hook.paneCalloutClass +
              " " +
              hook.paneCalloutClass +
              "-" +
              value.tone,
          );
        append(
          group,
          ...value.children.map((child) =>
            renderNode(context, lang, child),
          ),
        );
        return group;
      }
      case "link": {
        const target = href(
          context.page.href,
          value.href,
        );
        const result = target
          ? anchor(target, "doc", "")
          : node("span", "");
        if (
          target &&
          target.origin === context.page.origin &&
          target.pathname.replace(/\/$/, "") ===
            context.page.pathname.replace(
              /\/$/,
              "",
            ) &&
          target.hash
        ) {
          result.addEventListener(
            "click",
            (event) => {
              if (
                !(event instanceof MouseEvent) ||
                event.defaultPrevented ||
                event.button !== 0 ||
                event.altKey ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey
              )
                return;
              // Bad fragment encodings fall through to the ordinary link.
              try {
                const heading =
                  context.headings.get(
                    decodeURIComponent(
                      target.hash.slice(1),
                    ),
                  );
                if (heading) {
                  event.preventDefault();
                  heading.scrollIntoView({
                    block: "start",
                  });
                }
              } catch {
                return;
              }
            },
          );
        }
        append(
          result,
          ...value.children.map((child) =>
            renderNode(context, lang, child),
          ),
        );
        return result;
      }
      case "illustration": {
        const target =
          value.href &&
          href(context.page.href, value.href);
        const result =
          target &&
          target.origin === context.page.origin
            ? anchor(target, "link", "")
            : node("span", "");
        result.textContent =
          value.alt ||
          (english(lang)
            ? "Illustration"
            : "図版");
        return result;
      }
      case "island": {
        const result = node("figure", "");
        append(
          result,
          ...value.children.map((child) =>
            renderNode(context, lang, child),
          ),
        );
        const caption = node("figcaption", "");
        caption.appendChild(
          original(context.page, lang),
        );
        result.appendChild(caption);
        return result;
      }
    }
  };
  const applyPaneTheme = (
    shell: PartnerShell,
    dark: boolean,
  ): void => {
    if (!shell.site) return;
    const scheme = dark
      ? shell.site.theme.dark
      : shell.site.theme.light;
    for (const color of constants.colors)
      shell.shell.style.setProperty(
        "--" + hook.prefix + "-" + color,
        scheme.palette[color],
      );
    for (const token of constants.syntaxKinds)
      shell.shell.style.setProperty(
        "--" + hook.prefix + "-code-" + token,
        scheme.syntax[token],
      );
  };
  const sidebarRow = (
    url: URL,
    item: PaneItem,
  ): HTMLElement => {
    const title = item.href
      ? link(
          url.href,
          {
            text: item.text,
            kind: item.kind,
            href: item.href,
          },
          hook.sidebar.link,
        )
      : node(
          "span",
          hook.sidebar.flat,
          item.text,
        );
    const row = node("li", "");
    if (!item.items.length) {
      row.appendChild(title);
      return row;
    }
    const disclosure = node(
      "details",
      hook.sidebar.subgroup,
    );
    const summary = node(
      "summary",
      "",
      item.text,
    );
    const children = node("ul", "");
    if (item.href) {
      const home = node("li", "");
      home.appendChild(title);
      children.appendChild(home);
    }
    append(
      children,
      ...item.items.map((child) =>
        sidebarRow(url, child),
      ),
    );
    append(disclosure, summary, children);
    row.appendChild(disclosure);
    return row;
  };
  const updatePartnerShell = (
    view: PartnerShell,
    page: URL,
  ): void => {
    const site = view.site;
    if (!site) return;
    const active = (
      item: HTMLAnchorElement,
    ): boolean =>
      item.origin === page.origin &&
      item.pathname.replace(/\/$/, "") ===
        page.pathname.replace(/\/$/, "");
    for (const item of view.sidebar.querySelectorAll(
      "a",
    )) {
      if (active(item)) {
        item.setAttribute("aria-current", "page");
        for (
          let parent = item.parentElement;
          parent && parent !== view.sidebar;
          parent = parent.parentElement
        )
          if (parent.tagName === "DETAILS")
            parent.setAttribute("open", "");
      } else {
        item.removeAttribute("aria-current");
      }
    }
    const relative = page.pathname.slice(
      site.base.length,
    );
    view.languageMenu.replaceChildren(
      ...site.languages.map((language) =>
        link(
          page.href,
          {
            text: language.label,
            href: language.base + relative,
            kind: "doc",
          },
          hook.sidebar.link,
        ),
      ),
    );
  };
  const buildPartnerShell = (
    page: URL,
    site?: PaneSite,
  ): PartnerShell => {
    const lang =
      site?.lang ??
      doc.documentElement?.getAttribute("lang") ??
      "";
    const title = site?.title ?? page.hostname;
    const brandHref = site
      ? page.origin + site.base
      : page.origin + "/";
    const shell = node("div", hook.shellClass);
    shell.setAttribute("lang", lang);
    shell.setAttribute(hook.sitePaneAttr, "");
    shell.setAttribute(hook.nativePaneAttr, "");
    const drawer = node(
      "input",
      hook.shellMenuClass,
    );
    drawer.type = "checkbox";
    const menuId =
      hook.prefix + "-pane-menu-" + String(++ids);
    drawer.setAttribute("id", menuId);
    const backdrop = node(
      "label",
      hook.shellBackdropClass,
    );
    backdrop.setAttribute("for", menuId);
    backdrop.setAttribute("aria-hidden", "true");
    const bar = node(
      "header",
      hook.shellBarClass,
    );
    const toggle = node(
      "label",
      hook.shellMenuButtonClass,
      english(lang) ? "Sections" : "目次",
    );
    toggle.setAttribute("for", menuId);
    toggle.hidden = !site;
    const brand = link(
      page.href,
      {
        text: title,
        href: brandHref,
        kind: "doc",
      },
      hook.shellBarBrandClass,
    );
    const host = node(
      "span",
      hook.paneHostnameClass,
      page.host,
    );
    const languages = node(
      "span",
      hook.paneActionsClass,
    );
    const scheme = node(
      "button",
      hook.btnClass + " " + hook.themeToggleClass,
      english(lang) ? "Theme" : "配色",
    );
    scheme.type = "button";
    append(
      bar,
      toggle,
      brand,
      host,
      languages,
      scheme,
    );
    const strip = node(
      "div",
      [
        hook.rowClass,
        hook.siteStripClass,
        site?.contentWidth === "fill"
          ? hook.shareClass
          : "",
      ].join(" "),
    );
    strip.setAttribute(hook.stripAttr, "");
    const sidebar = node(
      "aside",
      hook.colClass + " " + hook.shellSideClass,
    );
    if (!site) sidebar.hidden = true;
    if (site) {
      const start = link(
        page.href,
        {
          text: site.homeLabel ?? site.title,
          href: brandHref,
          kind: "doc",
        },
        hook.shellBrandClass,
      );
      const head = node(
        "header",
        hook.shellHeadClass,
      );
      const folding = node(
        "button",
        hook.shellFoldClass,
        english(lang) ? "Sections" : "目次",
      );
      folding.type = "button";
      folding.setAttribute(
        "aria-expanded",
        "true",
      );
      folding.addEventListener("click", () => {
        const minimized = shell.toggleAttribute(
          hook.shellMinAttr,
        );
        folding.setAttribute(
          "aria-expanded",
          String(!minimized),
        );
      });
      append(head, start, folding);
      const body = node(
        "div",
        hook.shellBodyClass,
      );
      const nav = node(
        "nav",
        site.sidebarStyle === "numbered"
          ? hook.sidebar.nav +
              " " +
              hook.sidebar.numbered
          : hook.sidebar.nav,
      );
      if (site.tagline)
        body.appendChild(
          node("p", "", site.tagline),
        );
      append(
        nav,
        ...site.nav.map((item) =>
          link(
            page.href,
            item,
            hook.sidebar.link,
          ),
        ),
      );
      for (const group of site.sidebar) {
        const disclosure = node(
          "details",
          hook.sidebar.group,
        );
        disclosure.open =
          site.sidebarGroups === "open";
        const summary = node(
          "summary",
          "",
          group.text,
        );
        const items = node("ul", "");
        append(
          items,
          ...group.items.map((row) =>
            sidebarRow(page, row),
          ),
        );
        append(disclosure, summary, items);
        nav.appendChild(disclosure);
      }
      body.appendChild(nav);
      if (site.footerLink)
        body.appendChild(
          link(
            page.href,
            site.footerLink,
            hook.sidebar.link,
          ),
        );
      append(
        body,
        ...site.social.map((item) =>
          link(
            page.href,
            item,
            hook.sidebar.link,
          ),
        ),
      );
      append(sidebar, head, body);
    }
    strip.appendChild(sidebar);
    append(shell, drawer, bar, backdrop, strip);
    const view = {
      shell,
      strip,
      sidebar,
      drawer,
      origin: page.origin,
      languageMenu: languages,
      ...(site ? { site } : {}),
    };
    applyPaneTheme(
      view,
      doc.documentElement?.classList.contains(
        "dark",
      ) ?? false,
    );
    themes.set(shell, view);
    updatePartnerShell(view, page);
    return view;
  };
  const frame = (
    entry: PaneEntry,
    lang: string,
    title: string,
    flags: ReadonlyArray<string>,
  ): Readonly<{
    col: HTMLElement;
    body: HTMLElement;
  }> => {
    const col = node(
      "article",
      [
        hook.colClass,
        hook.shellPageClass,
        ...flags,
      ].join(" "),
    );
    col.setAttribute("lang", lang);
    col.setAttribute(hook.columnAttr, entry.href);
    if (entry.span !== undefined)
      col.setAttribute(hook.spanAttr, entry.span);
    const head = node(
      "header",
      hook.shellHeadClass,
    );
    const label = node(
      "span",
      hook.shellTitleClass,
      title,
    );
    const close = node(
      "button",
      hook.btnClass,
      english(lang) ? "Close" : "閉じる",
    );
    close.type = "button";
    close.setAttribute("data-pane-close", "");
    close.addEventListener("click", () =>
      entry.close(col),
    );
    append(head, label, close);
    const body = node("div", hook.shellBodyClass);
    append(col, head, body);
    return { col, body };
  };
  const buildPartnerColumn = (
    entry: PaneEntry,
    site: PaneSite,
    page: PanePage,
  ): HTMLElement => {
    const url = new URL(entry.href);
    const sheet = page.layout === "sheet";
    const fill = site.contentWidth === "fill";
    const { col, body } = frame(
      entry,
      page.lang,
      page.title,
      [
        ...(sheet ? [hook.figurePageClass] : []),
        ...(fill ? [hook.siteFillClass] : []),
        ...(sheet && fill
          ? [hook.spanTwoClass]
          : []),
      ],
    );
    const main = node("main", hook.siteMainClass);
    const content = node(
      "div",
      sheet
        ? hook.figureBodyClass
        : hook.docClass,
    );
    const context = {
      page: new URL(url.origin + page.route),
      headings: new Map<string, HTMLElement>(),
    };
    if (sheet) {
      content.appendChild(
        node(
          "h1",
          hook.paneTitleClass,
          page.title,
        ),
      );
      if (page.description)
        content.appendChild(
          node("p", "", page.description),
        );
      if (!page.body.length)
        content.appendChild(
          original(url, page.lang),
        );
    }
    append(
      content,
      ...[...(page.hero ?? []), ...page.body].map(
        (value) =>
          renderNode(context, page.lang, value),
      ),
    );
    if (
      page.pager &&
      (page.pager.prev || page.pager.next)
    ) {
      const pager = node(
        "nav",
        hook.docPagerClass,
      );
      if (page.pager.prev)
        pager.appendChild(
          link(
            context.page.href,
            page.pager.prev,
            hook.docPagerLinkClass,
          ),
        );
      if (page.pager.next)
        pager.appendChild(
          link(
            context.page.href,
            page.pager.next,
            hook.docPagerLinkClass,
          ),
        );
      content.appendChild(pager);
    }
    main.appendChild(content);
    if (!sheet)
      main.appendChild(
        node(
          "footer",
          hook.docFootClass,
          "© " + site.copyright,
        ),
      );
    body.appendChild(main);
    return col;
  };
  const buildFallbackColumn = (
    entry: PaneEntry,
    lang: string,
  ): HTMLElement => {
    const target = new URL(entry.href);
    const name = target.host + target.pathname;
    const { col, body } = frame(
      entry,
      lang,
      name,
      [hook.paneFallbackClass],
    );
    append(
      body,
      node("h1", hook.paneTitleClass, name),
      node(
        "p",
        "",
        english(lang)
          ? "This page is unavailable in the column view."
          : "このページはカラム表示で開けません。",
      ),
      original(target, lang),
    );
    return col;
  };

  const observePaneLayout = (): (() => void) => {
    const root = doc.documentElement;
    const media = doc.defaultView?.matchMedia(
      "(max-width: 720px)",
    );
    const switcher = node(
      "nav",
      hook.paneSwitchClass,
    );
    const observed = new Map<
      HTMLElement,
      ResizeObserver
    >();
    let shells: HTMLElement[] = [];
    let active: HTMLElement | undefined;
    const adjust = (shell: HTMLElement): void => {
      const strip =
        shell.querySelector<HTMLElement>(
          "[" + hook.stripAttr + "]",
        );
      if (!strip) return;
      const width = shell.clientWidth;
      const drawer = width < 1024;
      shell.toggleAttribute(
        hook.paneDrawerAttr,
        drawer,
      );
      const sidebar =
        shell.querySelector<HTMLElement>(
          "." + hook.shellSideClass,
        );
      const space =
        width -
        (drawer
          ? 0
          : (sidebar?.offsetWidth ?? 0));
      strip.style.setProperty(
        "--" + hook.prefix + "-share-n",
        space >= 1760
          ? "3"
          : space >= 960
            ? "2"
            : "1",
      );
    };
    const scheme = (): void => {
      const dark =
        root.classList.contains("dark");
      for (const shell of shells) {
        const view = themes.get(shell);
        if (view) applyPaneTheme(view, dark);
      }
    };
    const show = (): void => {
      const narrow =
        media?.matches && shells.length > 1;
      for (const shell of shells) {
        const hidden =
          !!narrow && shell !== active;
        shell.hidden = hidden;
        shell.inert = hidden;
      }
      switcher.hidden = !narrow;
      if (narrow) {
        switcher.replaceChildren(
          ...shells.map((shell) => {
            const brand = shell.querySelector(
              "." + hook.shellBarBrandClass,
            );
            const name =
              brand?.textContent ||
              (english(root.lang)
                ? "Current site"
                : "現在のサイト");
            const button = node(
              "button",
              hook.btnClass,
              name,
            );
            button.type = "button";
            button.setAttribute(
              "aria-pressed",
              String(shell === active),
            );
            button.addEventListener(
              "click",
              () => {
                active = shell;
                show();
                shell
                  .querySelector<HTMLElement>(
                    "." + hook.shellBarBrandClass,
                  )
                  ?.focus();
              },
            );
            return button;
          }),
        );
      }
    };
    const sync = (): void => {
      const added = Array.from(
        doc.body.querySelectorAll<HTMLElement>(
          ":scope > ." + hook.shellClass,
        ),
      );
      if (
        added.length !== shells.length ||
        added.some(
          (shell, index) =>
            shell !== shells[index],
        )
      ) {
        active = added[added.length - 1];
        shells = added;
      }
      const split = shells.some((shell) =>
        shell.hasAttribute(hook.nativePaneAttr),
      );
      for (const [shell, resize] of observed) {
        if (split && shells.includes(shell))
          continue;
        resize.disconnect();
        observed.delete(shell);
        shell.removeAttribute(
          hook.paneDrawerAttr,
        );
        shell
          .querySelector<HTMLElement>(
            "[" + hook.stripAttr + "]",
          )
          ?.style.removeProperty(
            "--" + hook.prefix + "-share-n",
          );
      }
      if (!split) {
        switcher.remove();
        for (const shell of shells) {
          shell.hidden = false;
          shell.inert = false;
        }
        return;
      }
      if (!switcher.isConnected)
        doc.body.appendChild(switcher);
      switcher.setAttribute(
        "aria-label",
        english(root.lang)
          ? "Open sites"
          : "開いているサイト",
      );
      show();
      for (const shell of shells) {
        if (
          !observed.has(shell) &&
          typeof ResizeObserver !== "undefined"
        ) {
          const resize = new ResizeObserver(() =>
            adjust(shell),
          );
          resize.observe(shell);
          observed.set(shell, resize);
        }
        adjust(shell);
      }
      scheme();
    };
    const styles = new MutationObserver(scheme);
    styles.observe(root, {
      attributes: true,
      attributeFilter: ["class"],
    });
    const children = new MutationObserver(sync);
    children.observe(doc.body, {
      childList: true,
    });
    media?.addEventListener("change", show);
    doc.addEventListener("plgg:columns", sync);
    sync();
    return () => {
      styles.disconnect();
      children.disconnect();
      media?.removeEventListener("change", show);
      doc.removeEventListener(
        "plgg:columns",
        sync,
      );
      for (const resize of observed.values())
        resize.disconnect();
      for (const shell of shells) {
        shell.removeAttribute(
          hook.paneDrawerAttr,
        );
        shell.hidden = false;
        shell.inert = false;
        shell
          .querySelector<HTMLElement>(
            "[" + hook.stripAttr + "]",
          )
          ?.style.removeProperty(
            "--" + hook.prefix + "-share-n",
          );
      }
      switcher.remove();
    };
  };

  return {
    buildPartnerShell,
    updatePartnerShell,
    buildPartnerColumn,
    buildFallbackColumn,
    applyPaneTheme,
    observePaneLayout,
  };
};

export const partnerPaneRenderer = (
  doc: Document,
  partners: ReadonlyArray<string>,
  hostOrigin: string,
) =>
  makePartnerPaneRenderer(
    doc,
    paneHooks,
    paneConstants,
    makePaneUrls(paneConstants),
    partners,
    hostOrigin,
  );

export const paneRendererScript = (): string =>
  "(" +
  makePartnerPaneRenderer.toString() +
  ")(document," +
  JSON.stringify(paneHooks) +
  ",paneConstants,paneUrls,partners,location.origin)";
