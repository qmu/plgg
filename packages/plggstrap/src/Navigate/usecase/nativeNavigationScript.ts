import {
  columnAttr,
  embeddersMeta,
  embedParam,
  navHookName,
  partnersMeta,
  spanAttr,
  stripAttr,
} from "plggstrap/Navigate/model/marker";
import {
  directAttr,
  leavingAttr,
  openedAttr,
  nativeReaderAttr,
  legacyPaneChildAttr,
  shellClass,
  shellRailClass,
} from "plggstrap/Meta/model/classHooks";
import {
  paneConstants,
  type PaneSite,
} from "plggstrap/Navigate/model/PaneJson";
import { makePaneUrls } from "plggstrap/Navigate/usecase/rebasePartnerUrl";
import { makePaneCodec } from "plggstrap/Navigate/usecase/asPaneJson";
import {
  paneFetcherScript,
  type partnerPageFetcher,
} from "plggstrap/Navigate/usecase/fetchPartnerPage";
import {
  paneRendererScript,
  type partnerPaneRenderer,
} from "plggstrap/Navigate/usecase/renderPartnerPane";
import {
  paneCompositionScript,
  type PaneTarget,
  type paneComposition,
} from "plggstrap/Navigate/usecase/paneComposition";
import { localPaneColumn } from "plggstrap/Navigate/usecase/localPaneColumn";

const hooks = {
  column: columnAttr,
  strip: stripAttr,
  shell: shellClass,
  rail: shellRailClass,
  span: spanAttr,
  nav: navHookName,
  direct: directAttr,
  opened: openedAttr,
  leaving: leavingAttr,
  embedders: embeddersMeta,
  embed: embedParam,
  legacySite: legacyPaneChildAttr,
  reader: nativeReaderAttr,
};

const install = (
  h: Readonly<typeof hooks>,
  state: ReturnType<typeof paneComposition>,
  renderer: ReturnType<
    typeof partnerPaneRenderer
  >,
  fetchPartner: ReturnType<
    typeof partnerPageFetcher
  >,
  fetchLocal: typeof localPaneColumn,
  permitsOrigin: (
    allow: ReadonlyArray<string>,
    value: string,
  ) => boolean,
): void => {
  type View = ReturnType<
    typeof renderer.buildPartnerShell
  >;
  type Prepared = Readonly<{
    target: PaneTarget;
    node: HTMLElement;
    site?: PaneSite;
    activate?: () => void;
    fallback?: boolean;
  }>;
  type Mounted = Prepared & { view?: View };
  const host =
    document.querySelector<HTMLElement>(
      "." + h.shell,
    );
  const strip = host?.querySelector<HTMLElement>(
    "[" + h.strip + "]",
  );
  if (!host || !strip) return;
  const root = document.documentElement;
  const origin = location.origin;
  const initialUrl = new URL(location.href);
  const embedders = (
    document
      .querySelector(
        'meta[name="' + h.embedders + '"]',
      )
      ?.getAttribute("content") ?? ""
  )
    .split(/\s+/)
    .filter((peer) =>
      permitsOrigin([peer], peer),
    );
  const framed =
    window.parent !== window &&
    initialUrl.searchParams.get(h.embed) ===
      "site" &&
    embedders.length > 0;
  const tell = (
    type: string,
    title?: string,
  ): void =>
    embedders.forEach((peer) =>
      window.parent.postMessage(
        { type, title },
        peer,
      ),
    );
  if (framed) {
    root.setAttribute(h.legacySite, "");
    window.addEventListener(
      "message",
      (event) => {
        if (
          event.source !== window.parent ||
          !permitsOrigin(embedders, event.origin)
        )
          return;
        const data: unknown = event.data;
        if (
          typeof data === "object" &&
          data !== null &&
          "type" in data &&
          data.type === "pm:scheme" &&
          "scheme" in data &&
          (data.scheme === "dark" ||
            data.scheme === "light")
        )
          root.classList.toggle(
            "dark",
            data.scheme === "dark",
          );
      },
    );
    tell("pm:title", document.title);
  }
  root.setAttribute(h.reader, "");
  renderer.observePaneLayout();

  // A single ordered list represents committed pages across all strips.
  let entries: ReadonlyArray<Mounted> =
    Array.from(
      strip.querySelectorAll<HTMLElement>(
        ":scope > [" + h.column + "]",
      ),
    )
      .flatMap((node) => {
        const target = state.hostMarker(
          node.getAttribute(h.column) ?? "",
          node.getAttribute(h.span) ?? "",
        );
        return target ? [{ target, node }] : [];
      })
      .slice(0, state.limit + 1);
  let work = new AbortController();
  const begin = (): AbortSignal => {
    work.abort();
    work = new AbortController();
    return work.signal;
  };
  const reveal = (node: HTMLElement): void => {
    const behavior = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches
      ? "auto"
      : "smooth";
    // the strip itself scrolls so the new column
    // lands at its right edge; the columns settle
    // their widths after insertion, so it follows
    // the new column's size for a moment
    const go = (): void =>
      strip.scrollTo({
        left: Math.max(
          0,
          strip.scrollLeft +
            node.getBoundingClientRect().right -
            strip.getBoundingClientRect().right,
        ),
        behavior,
      });
    requestAnimationFrame(go);
    const watch = new ResizeObserver(go);
    watch.observe(node);
    setTimeout(() => watch.disconnect(), 1000);
    node.querySelector("mark")?.scrollIntoView({
      block: "center",
      behavior,
    });
  };
  // a partner run opens with that site's own
  // sidebar, a rail of the same strip that folds
  // with the host's
  const sides = new Map<string, HTMLElement>();
  const sideFor = (
    entry: Mounted,
  ): HTMLElement | undefined => {
    const site = entry.site ?? entry.view?.site;
    if (!site) return undefined;
    const key = entry.target.origin + site.base;
    const known = sides.get(key);
    if (known) return known;
    const view = renderer.buildPartnerShell(
      new URL(entry.target.href),
      site,
    );
    const side = view.sidebar;
    renderer.updatePartnerShell(
      view,
      new URL(entry.target.href),
    );
    for (const button of side.querySelectorAll(
      "button",
    ))
      button.hidden = true;
    view.shell.remove();
    sides.set(key, side);
    return side;
  };
  // a partner column wears the host column's
  // classes, so its spacing and type match
  const adopt = (
    node: HTMLElement,
    template: HTMLElement,
  ): void => {
    const parts = [
      ":scope > header",
      ":scope > div",
      "main",
      "main > div",
    ];
    const pairs: Array<
      [Element | null, Element | null]
    > = [
      [node, template],
      ...parts.map(
        (
          part,
        ): [Element | null, Element | null] => [
          node.querySelector(part),
          template.querySelector(part),
        ],
      ),
    ];
    for (const [mine, theirs] of pairs)
      if (mine && theirs)
        for (const name of theirs.classList)
          mine.classList.add(name);
  };
  // a CLOSED column is marked leaving, and stays until
  // the animation the stylesheet starts on that mark has
  // run; with none (none declared, or the reader asked
  // for less motion) it goes now. Its parts keep the
  // width they had, so the column slides shut over its
  // content instead of re-wrapping it as it narrows.
  const leave = (node: HTMLElement): void => {
    for (const part of node.children)
      if (part instanceof HTMLElement)
        part.style.minWidth =
          part.getBoundingClientRect().width +
          "px";
    node.setAttribute(h.leaving, "");
    const running = node.getAnimations();
    if (running.length === 0) {
      node.remove();
      return;
    }
    const done = (): void => node.remove();
    void Promise.all(
      running.map((motion) => motion.finished),
    ).then(done, done);
  };
  const commit = (
    next: ReadonlyArray<Mounted>,
    closing?: HTMLElement,
  ): void => {
    // marked before anything is placed, so the strip
    // places the remaining columns around it, not
    // against it, while it folds away where it stood
    closing?.setAttribute(h.leaving, "");
    const after = (
      item: Element,
    ): Element | null => {
      const sibling = item.nextElementSibling;
      return sibling?.hasAttribute(h.leaving)
        ? after(sibling)
        : sibling;
    };
    const previous = entries;
    const oldShells = new Set(
      previous.flatMap((entry) =>
        entry.view ? [entry.view] : [],
      ),
    );
    const used = new Set<View>();
    let adjacent: View | undefined;
    let tail: HTMLElement | undefined;
    const result: Mounted[] = [];
    const template = next.find(
      (entry) => entry.target.origin === origin,
    )?.node;
    const placed = new Set<HTMLElement>();
    const items: HTMLElement[] = [];
    next.forEach((entry, index) => {
      const partner =
        entry.target.origin !== origin;
      const run =
        partner &&
        next[index - 1]?.target.origin !==
          entry.target.origin;
      const side = run
        ? sideFor(entry)
        : undefined;
      if (side) items.push(side);
      if (partner && template)
        adopt(entry.node, template);
      items.push(entry.node);
    });
    for (const item of items) {
      // every page, host or partner, is a column of
      // the one strip: they scroll side by side
      const into = strip;
      const before =
        (tail ? after(tail) : undefined) ??
        (!tail
          ? Array.from(into.children).find(
              (item) =>
                !item.hasAttribute(h.leaving) &&
                (item.hasAttribute(h.column) ||
                  item.matches(
                    "." +
                      h.rail +
                      ",.pm-doc-strip-room",
                  )),
            )
          : undefined);
      if (
        item !== before &&
        (item.parentElement !== into ||
          (tail && after(tail) !== item))
      )
        into.insertBefore(item, before ?? null);
      tail = item;
      placed.add(item);
    }
    for (const side of sides.values())
      if (!placed.has(side)) side.remove();
    for (const entry of next)
      result.push({
        ...entry,
        ...(adjacent ? { view: adjacent } : {}),
      });
    entries = result;
    for (const entry of previous) {
      if (
        !result.some(
          (item) => item.node === entry.node,
        )
      ) {
        if (entry.node === closing)
          leave(entry.node);
        else entry.node.remove();
      }
    }
    for (const view of oldShells)
      if (!used.has(view)) view.shell.remove();
    for (const view of used) {
      const first = result.find(
        (entry) => entry.view === view,
      );
      if (first)
        renderer.updatePartnerShell(
          view,
          new URL(
            first.target.origin +
              first.target.path,
          ),
        );
    }
    for (const [
      index,
      entry,
    ] of result.entries()) {
      const right = result[index + 1]?.target;
      for (const anchor of entry.node.querySelectorAll<HTMLAnchorElement>(
        "a[href]",
      )) {
        if (
          right &&
          !anchor.hasAttribute(h.direct) &&
          anchor.origin === right.origin &&
          anchor.pathname.replace(/\/$/, "") ===
            right.path.replace(/\/$/, "")
        )
          anchor.setAttribute(h.opened, "");
        else anchor.removeAttribute(h.opened);
      }
      if (
        !previous.some(
          (item) => item.node === entry.node,
        )
      )
        entry.activate?.();
    }
    document.dispatchEvent(
      new Event("plgg:columns"),
    );
  };

  const closeColumn = (
    node: HTMLElement,
  ): void => {
    const index = entries.findIndex(
      (entry) => entry.node === node,
    );
    if (index < 0) return;
    if (framed && index === 0) {
      begin();
      tell("pm:close");
      return;
    }
    if (entries.length <= 1) return;
    begin();
    const remaining = entries.filter(
      (entry) => entry.node !== node,
    );
    const head = remaining[0];
    if (!head) return;
    if (index === 0) {
      location.assign(
        head.fallback
          ? head.target.href
          : state.handoff(
              head.target,
              remaining
                .slice(1)
                .map((entry) => entry.target),
            ),
      );
      return;
    }
    commit(remaining, node);
    history.pushState(
      null,
      "",
      state.urlFor(
        head.target,
        entries
          .slice(1)
          .map((entry) => entry.target),
      ),
    );
    const adjacent =
      entries[index] ?? entries[index - 1];
    const neighbour = adjacent?.node.closest(
      "[hidden]",
    )
      ? entries.find(
          (entry) =>
            !entry.node.closest("[hidden]"),
        )
      : adjacent;
    if (neighbour) {
      neighbour.node.setAttribute(
        "tabindex",
        "-1",
      );
      neighbour.node.focus({
        preventScroll: true,
      });
    }
  };
  document.addEventListener(
    "plgg:close-column",
    (event) => {
      if (
        event instanceof CustomEvent &&
        event.detail instanceof HTMLElement
      )
        closeColumn(event.detail);
    },
  );

  const prepare = async (
    target: PaneTarget,
    signal: AbortSignal,
  ): Promise<Prepared | undefined> => {
    if (target.origin === origin) {
      const local = await fetchLocal(
        target,
        state.urlFor(target, []),
        h.column,
        h.span,
        signal,
      );
      return local
        ? { ...local, target }
        : undefined;
    }
    const found = await fetchPartner(
      target.href,
      signal,
    );
    if (signal.aborted) return undefined;
    const input = {
      href: target.href,
      span: target.span,
      close: closeColumn,
    };
    if (found) {
      try {
        return {
          target,
          site: found.site,
          node: renderer.buildPartnerColumn(
            input,
            found.site,
            found.page,
          ),
        };
      } catch {
        // A render failure uses the same checked direct destination.
      }
    }
    return {
      target,
      fallback: true,
      node: renderer.buildFallbackColumn(
        input,
        root.lang,
      ),
    };
  };

  const placeAfter = async (
    index: number,
    target: PaneTarget,
  ): Promise<boolean> => {
    const source = entries[index];
    const head = entries[0];
    if (
      !source ||
      !head ||
      index >= state.limit ||
      (target.origin === origin &&
        source.target.origin !== origin)
    )
      return false;
    const signal = begin();
    const ready = await prepare(target, signal);
    if (
      signal.aborted ||
      entries[index]?.node !== source.node
    )
      return false;
    const prefix = entries.slice(0, index + 1);
    const url = state.urlFor(head.target, [
      ...prefix
        .slice(1)
        .map((entry) => entry.target),
      target,
    ]);
    if (!ready) {
      if (target.origin === origin)
        location.assign(url);
      return false;
    }
    commit([...prefix, ready]);
    history.pushState(null, "", url);
    reveal(ready.node);
    return true;
  };

  const lastHost = (): number =>
    entries.reduce(
      (last, entry, index) =>
        entry.target.origin === origin
          ? index
          : last,
      -1,
    );
  const openFrom = (
    index: number,
    route: string,
    span = "",
  ): Promise<boolean> => {
    const target = state.target(route, span);
    return target
      ? placeAfter(index, target)
      : Promise.resolve(false);
  };
  const open = (
    route: string,
    span = "",
  ): Promise<boolean> => {
    const target = state.target(route, span);
    if (!target) return Promise.resolve(false);
    return placeAfter(
      target.origin === origin
        ? lastHost()
        : entries.length - 1,
      target,
    );
  };
  const columnOf = (node: Node): number =>
    entries.findIndex((entry) =>
      entry.node.contains(node),
    );

  const reconcile =
    async (): Promise<boolean> => {
      const url = new URL(location.href);
      const want = state.decode(url);
      const head = entries[0];
      if (!head || !want.head) return false;
      if (want.head.path !== head.target.path) {
        location.reload();
        return false;
      }
      const signal = begin();
      const targets = [want.head, ...want.rest];
      let end = 1;
      while (end < targets.length) {
        const target = targets[end];
        const shown = entries[end];
        if (
          !target ||
          !shown ||
          !state.same(shown.target, target)
        )
          break;
        end++;
      }
      const next: Mounted[] = [
        { ...head, target: want.head },
        ...entries.slice(1, end),
      ];
      for (const target of targets.slice(end)) {
        const page = await prepare(
          target,
          signal,
        );
        if (signal.aborted) return false;
        if (page) next.push(page);
      }
      if (signal.aborted) return false;
      if (want.head.span)
        head.node.setAttribute(
          h.span,
          want.head.span,
        );
      else head.node.removeAttribute(h.span);
      commit(next);
      if (
        want.repair ||
        next.length !== targets.length
      )
        history.replaceState(
          history.state,
          "",
          state.urlFor(
            want.head,
            next
              .slice(1)
              .map((entry) => entry.target),
            url.hash,
          ),
        );
      for (const entry of entries) {
        if (entry.target.span)
          entry.node
            .querySelector("mark")
            ?.scrollIntoView({ block: "center" });
      }
      return true;
    };

  const plain = (
    event: MouseEvent,
    anchor: HTMLAnchorElement,
  ): boolean =>
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !anchor.hasAttribute(h.direct) &&
    !anchor.hasAttribute("download") &&
    (!anchor.target ||
      anchor.target === "_self") &&
    !anchor.search &&
    !anchor.hash;
  const linkTarget = (
    anchor: HTMLAnchorElement,
  ): PaneTarget | undefined => {
    if (
      /\.(?:html?|pdf|svg|png|jpe?g|zip|json|xml|css|js)$/i.test(
        anchor.pathname,
      )
    )
      return undefined;
    return state.target(
      anchor.origin === origin
        ? anchor.pathname
        : anchor.href,
    );
  };
  const claims = (
    event: MouseEvent,
    anchor: HTMLAnchorElement,
  ): boolean =>
    plain(event, anchor) && !!linkTarget(anchor);
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element))
      return;
    const anchor = event.target.closest("a");
    if (
      !(anchor instanceof HTMLAnchorElement) ||
      !claims(event, anchor)
    )
      return;
    const target = linkTarget(anchor);
    if (!target) return;
    const source = columnOf(anchor);
    const shell = anchor.closest("." + h.shell);
    const mounted =
      source >= 0
        ? entries[source]
        : entries.find(
            (entry) =>
              entry.view?.shell === shell,
          );
    if (
      target.origin === origin &&
      (mounted?.view || source < 0)
    )
      return;
    if (!shell || (!mounted && shell !== host))
      return;
    const from =
      mounted?.view && source < 0
        ? entries.findIndex(
            (entry) =>
              entry.view === mounted.view,
          ) - 1
        : source < 0
          ? lastHost()
          : source;
    if (
      from < 0 ||
      from >= state.limit ||
      entries.length > state.limit
    )
      return;
    event.preventDefault();
    void placeAfter(from, target);
  });
  window.addEventListener("popstate", () => {
    void reconcile();
  });
  Object.defineProperty(window, h.nav, {
    configurable: true,
    value: {
      open,
      openFrom,
      columnOf,
      claims,
      reconcile,
      closeColumn,
      fold: (at: number) => {
        const found = entries[at];
        if (found) closeColumn(found.node);
      },
      entryOf: state.entryOf,
      current: () =>
        entries.map((entry) =>
          state.encodeEntry(origin, entry.target),
        ),
      entries: () =>
        state
          .decode(new URL(location.href))
          .rest.map((entry) =>
            state.encodeEntry(origin, entry),
          ),
      target: () => {
        const want = state.decode(
          new URL(location.href),
        );
        return [
          ...(want.head ? [want.head] : []),
          ...want.rest,
        ].map((entry) =>
          state.encodeEntry(origin, entry),
        );
      },
      urlFor: (list: ReadonlyArray<string>) => {
        const head = entries[0];
        if (!head) return location.pathname;
        const probe = new URL(location.href);
        probe.searchParams.set(
          "c",
          list.join(","),
        );
        return state
          .urlFor(
            head.target,
            state.decode(probe).rest,
          )
          .slice(origin.length);
      },
    },
  });
  void reconcile();
};

export const nativeNavigationScript = (
  base: string,
): string =>
  "(function(){const base=" +
  JSON.stringify(
    base.endsWith("/") ? base : base + "/",
  ).replace(/</g, "\\u003c") +
  ";const paneConstants=" +
  JSON.stringify(paneConstants) +
  ";const paneUrls=(" +
  makePaneUrls.toString() +
  ")(paneConstants);" +
  "const paneCodec=(" +
  makePaneCodec.toString() +
  ")(paneConstants,paneUrls);" +
  "const partners=(document.querySelector('meta[name=" +
  partnersMeta +
  "]')?.getAttribute('content')||'').split(/\\s+/).filter(Boolean);" +
  "(" +
  install.toString() +
  ")(" +
  JSON.stringify(hooks) +
  "," +
  paneCompositionScript() +
  "," +
  paneRendererScript() +
  "," +
  paneFetcherScript() +
  ",(" +
  localPaneColumn.toString() +
  "),paneUrls.originAllowed);})();";
