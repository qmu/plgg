import { type Option, matchOption, none, some } from "plgg";
import { cmdBrowser, type Cmd } from "plgg-view/Program/model/Cmd";
import { custom, type Sub } from "plgg-view/Program/model/Sub";
import { isSafeAttrName, safeAttrValue } from "plgg-view/Html/usecase/escape";

export type ElementMetrics = Readonly<{
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  clientWidth: number;
  clientHeight: number;
  scrollWidth: number;
  scrollHeight: number;
  scrollLeft: number;
  scrollTop: number;
}>;

export type RootAttributes = Readonly<Record<string, string | null | undefined>>;

export const setRootAttributes = (root: Element, attrs: RootAttributes): void => {
  for (const [name, value] of Object.entries(attrs)) {
    if (!isSafeAttrName(name)) continue;
    const safe = value == null ? null : safeAttrValue(name, value);
    if (root.getAttribute(name) === safe) continue;
    if (safe === null) root.removeAttribute(name);
    else root.setAttribute(name, safe);
  }
};

const elementById = (root: Element, id: string): Element | undefined => {
  const node = root.ownerDocument.getElementById(id);
  return node && root.contains(node) ? node : undefined;
};

const rect = (node: Element): ElementMetrics => {
  const { left, right, top, bottom, width, height } = node.getBoundingClientRect();
  const { clientWidth, clientHeight, scrollWidth, scrollHeight, scrollLeft, scrollTop } = node;
  return { left, right, top, bottom, width, height, clientWidth, clientHeight, scrollWidth, scrollHeight, scrollLeft, scrollTop };
};

const refs = (root: ParentNode, hook: string): Element[] =>
  Array.from(root.querySelectorAll("[data-plgg-ref]"))
    .filter(node => node.getAttribute("data-plgg-ref") === hook);

const act = (id: string, apply: (node: Element) => void): Cmd<never> =>
  cmdBrowser<never>(root => {
    const node = elementById(root, id);
    if (node) apply(node);
    return none();
  });

export const focus = (id: string, options?: FocusOptions): Cmd<never> =>
  act(id, node => { if ("focus" in node && typeof node.focus === "function") node.focus(options); });

export const blur = (id: string): Cmd<never> =>
  act(id, node => { if ("blur" in node && typeof node.blur === "function") node.blur(); });

export const scrollTo = (id: string, options: ScrollToOptions): Cmd<never> =>
  act(id, node => node.scrollTo(options));

export const scrollIntoView = (id: string, options?: ScrollIntoViewOptions): Cmd<never> =>
  act(id, node => node.scrollIntoView(options));

export const measure = <Msg>(id: string, toMsg: (metrics: ElementMetrics | undefined) => Msg): Cmd<Msg> =>
  cmdBrowser<Msg>(root => {
    const node = elementById(root, id);
    return some(toMsg(node && rect(node)));
  });

export const measureAll = <Msg>(hook: string, toMsg: (metrics: readonly ElementMetrics[]) => Msg): Cmd<Msg> =>
  cmdBrowser(root => some(toMsg(refs(root, hook).map(rect))));

export const metrics = (id: string, doc: Document = document): ElementMetrics | undefined => {
  const node = doc.getElementById(id);
  return node ? rect(node) : undefined;
};

export const metricsAll = (hook: string, doc: Document = document): readonly ElementMetrics[] =>
  refs(doc, hook).map(rect);

export const rootAttributes = (attrs: RootAttributes): Cmd<never> =>
  cmdBrowser<never>(root => {
    setRootAttributes(root.ownerDocument.documentElement, attrs);
    return none();
  });

/** Write using the Clipboard API while the originating user gesture is active. */
export const clipboardWrite = <Msg>(text: string, toMsg: (written: boolean) => Msg): Cmd<Msg> =>
  cmdBrowser(async root => {
    try {
      const clipboard = root.ownerDocument.defaultView?.navigator.clipboard;
      if (!clipboard) return some(toMsg(false));
      await clipboard.writeText(text);
    } catch {
      return some(toMsg(false));
    }
    return some(toMsg(true));
  });

export const readStorage = (key: string, doc: Document = document): string | undefined => {
  try {
    return doc.defaultView?.localStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
};

export const writeStorage = (key: string, value: string | undefined): Cmd<never> =>
  cmdBrowser<never>(root => {
    try {
      const storage = root.ownerDocument.defaultView?.localStorage;
      if (value === undefined) storage?.removeItem(key);
      else storage?.setItem(key, value);
    } catch {
      // Storage may be disabled by the browser.
    }
    return none();
  });

export const replaceQueryParam = (key: string, value: string | undefined): Cmd<never> =>
  cmdBrowser<never>(root => {
    const view = root.ownerDocument.defaultView;
    if (view) {
      const url = new URL(view.location.href);
      if (value === undefined) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
      if (url.href !== view.location.href) view.history.replaceState(view.history.state, "", url);
    }
    return none();
  });

export const readText = (id: string, doc: Document = document): string | undefined =>
  doc.getElementById(id)?.textContent ?? undefined;

/** Parse the named boot payload before mounting the view. */
export const readJson = <T>(id: string, decode: (value: unknown) => T | undefined, doc: Document = document): T | undefined => {
  const text = readText(id, doc);
  if (text === undefined) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  return decode(parsed);
};

const noop = (): void => undefined;

export const mountById = (
  id: string,
  mount: (root: Element) => () => void,
  doc: Document = document,
): (() => void) | undefined => {
  const root = doc.getElementById(id);
  return root ? mount(root) : undefined;
};

export const documentEvent = <Msg>(
  key: string,
  event: string,
  toMsg: (event: Event) => Option<Msg>,
  options?: AddEventListenerOptions,
): Sub<Msg> => custom(key, dispatch => {
  const handle = (event: Event): void => matchOption(noop, dispatch)(toMsg(event));
  document.addEventListener(event, handle, options);
  return () => document.removeEventListener(event, handle, options);
});

export const outsidePointer = <Msg>(key: string, id: string | readonly string[], toMsg: (event: PointerEvent) => Msg): Sub<Msg> =>
  documentEvent(key, "pointerdown", event => {
    if (!(event instanceof PointerEvent)) return none();
    const path = event.composedPath();
    const elements = (typeof id === "string" ? [id] : id).map(name => document.getElementById(name));
    return elements.some(element => element !== null) &&
      !elements.some(element => element !== null && path.includes(element))
      ? some(toMsg(event))
      : none();
  }, { capture: true });

export const escape = <Msg>(key: string, toMsg: (event: KeyboardEvent) => Option<Msg>): Sub<Msg> =>
  documentEvent(key, "keydown", event =>
    event instanceof KeyboardEvent && event.key === "Escape" && !event.defaultPrevented && !event.isComposing
      ? toMsg(event)
      : none());

export const resize = <Msg>(key: string, toMsg: () => Msg): Sub<Msg> =>
  custom(key, dispatch => listen(window, "resize", () => dispatch(toMsg()), { passive: true }));

export const visible = (doc: Document = document): boolean => doc.visibilityState !== "hidden";

export const visibility = <Msg>(key: string, toMsg: (visible: boolean) => Msg): Sub<Msg> =>
  custom(key, dispatch => onPageEvent("visibilitychange", () => dispatch(toMsg(visible()))));

/** Own the lifetime of a browser integration's EventTarget listener. */
export const listen = <E extends Event = Event>(
  target: EventTarget,
  event: string,
  callback: (event: E) => void,
  options?: AddEventListenerOptions,
): (() => void) => {
  const handler: EventListener = value => callback(value as E);
  target.addEventListener(event, handler, options);
  return () => target.removeEventListener(event, handler, options);
};

type PageEventMap = Pick<WindowEventMap, "online" | "offline" | "pageshow" | "pagehide"> &
  Pick<DocumentEventMap, "visibilitychange">;

export const onPageEvent = <K extends keyof PageEventMap>(
  type: K,
  callback: (event: PageEventMap[K]) => void,
  doc: Document = document,
): (() => void) => {
  const target = type === "visibilitychange" ? doc : doc.defaultView;
  return target ? listen(target, type, callback) : noop;
};

export const viewportReady = (
  callback: () => void,
  doc: Pick<Document, "defaultView" | "readyState"> = document,
): (() => void) => {
  const view = doc.defaultView;
  if (!view) return noop;
  if (doc.readyState !== "complete") return listen(view, "load", callback, { once: true });
  if (typeof view.requestAnimationFrame !== "function") {
    callback();
    return noop;
  }
  const frame = view.requestAnimationFrame(callback);
  return () => view.cancelAnimationFrame(frame);
};

export const observeResize = (id: string, callback: () => void, doc: Document = document): (() => void) => {
  const node = doc.getElementById(id);
  const Resize = doc.defaultView?.ResizeObserver;
  if (!node || !Resize) return noop;
  const observer = new Resize(callback);
  observer.observe(node);
  return () => observer.disconnect();
};

export const selectText = (id: string): Cmd<never> =>
  act(id, node => { if ("select" in node && typeof node.select === "function") node.select(); });

/** Send a document-level custom event for an external browser integration. */
export const emit = (event: string, detail?: unknown): Cmd<never> =>
  cmdBrowser<never>(root => {
    root.ownerDocument.dispatchEvent(new CustomEvent(event, { detail, bubbles: true }));
    return none();
  });

/** Listen to an event at the named view hook, including non-bubbling events. */
export const elementEvent = <Msg>(
  key: string,
  id: string,
  event: string,
  toMsg: (event: Event) => Option<Msg>,
  options?: AddEventListenerOptions,
): Sub<Msg> => documentEvent(key, event, value =>
  value.target === document.getElementById(id) ? toMsg(value) : none(),
{ ...options, capture: true });

export const detailsOpen = (id: string, open: boolean, ref?: string): Cmd<never> =>
  act(id, node => {
    const details = ref === undefined ? node : refs(node, ref)[0];
    if (details?.localName === "details") details.toggleAttribute("open", open);
  });

export const isVisible = (id: string, doc: Document = document): boolean => {
  const node = doc.getElementById(id);
  if (!node || node.getClientRects().length === 0) return false;
  return doc.defaultView?.getComputedStyle(node).visibility !== "hidden";
};

export const setValidity = (id: string, message: string, report = false): Cmd<never> =>
  act(id, node => {
    if (!("setCustomValidity" in node) || typeof node.setCustomValidity !== "function") return;
    node.setCustomValidity(message);
    if (report && "reportValidity" in node && typeof node.reportValidity === "function") {
      node.reportValidity();
    }
  });

export const Browser = {
  focus, blur, scrollTo, scrollIntoView, selectText, detailsOpen, setValidity,
  measure, measureAll, metrics, metricsAll, visible, isVisible,
  clipboardWrite, readStorage, writeStorage, rootAttributes, replaceQueryParam,
  mountById, readText, readJson, emit,
  documentEvent, elementEvent, outsidePointer, escape, resize, visibility,
  onPageEvent, viewportReady, observeResize, listen,
} as const;
