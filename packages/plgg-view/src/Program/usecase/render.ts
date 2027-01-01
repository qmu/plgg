import { hydrationKeyAttribute } from "plgg-view/Html/model/Attribute";
import {
  Option,
  SoftStr,
  Float,
  some,
  none,
  pipe,
  fromNullable,
  chainOption,
  matchOption,
  isSome,
} from "plgg";
import {
  Html,
  ElementContent,
} from "plgg-view/Html/model/Html";
import {
  Attribute,
  HostLifecycle,
  Motion,
  Frame,
  easeOut,
  easeInOut,
} from "plgg-view/Html/model/Attribute";
import {
  isSafeAttrName,
  safeAttrValue,
} from "plgg-view/Html/usecase/escape";

/**
 * The DOM event payload a handler receives: the target's `value` where it has
 * one (input/textarea/select, narrowed via `instanceof`, never cast), else `""`.
 */
const payloadOf = (event: Event): SoftStr =>
  event.target instanceof HTMLInputElement ||
  event.target instanceof HTMLTextAreaElement ||
  event.target instanceof HTMLSelectElement
    ? event.target.value
    : "";

/**
 * Per-DOM-node event bookkeeping (kept off the node, in the renderer's
 * {@link Wiring} registry, so no expando property and no cast is needed):
 * `on` is the current handler for each wired event, `attached` records which
 * events already carry a real listener. Patching swaps an `on` entry; the
 * single attached listener reads it live — so a re-render never adds, removes,
 * or duplicates DOM listeners (no leaks, no stale closures).
 */
type EventDecoder<Msg> = (
  event: Event,
) => Option<Msg>;
type MountedHost = Readonly<{
  cleanup: () => void;
}>;

type NodeWiring<Msg> = Readonly<{
  on: Map<SoftStr, EventDecoder<Msg>>;
  attached: Map<SoftStr, EventListener>;
}>;

/**
 * Everything the renderer threads through the tree: the app's `dispatch` and a
 * weak registry of per-node event {@link NodeWiring}. One {@link Wiring} is
 * created per mount by {@link makeRenderer}; the `WeakMap` lets node bookkeeping
 * be collected with the nodes themselves.
 */
export type Wiring<Msg> = Readonly<{
  hosts: WeakMap<Element, MountedHost>;
  pendingHosts: Map<Element, HostLifecycle<Msg>>;
  dispatch: (msg: Msg) => void;
  registry: WeakMap<Element, NodeWiring<Msg>>;
  play: Play;
  // a keyed node remembers its `key` here (off the node, no expando/cast) so the
  // keyed child reconcile can match a live DOM node to its vnode across renders.
  keyed: WeakMap<Element, SoftStr>;
  // nodes mid-exit: held in the DOM until their exit motion ends. The keyed
  // reconcile skips them when matching so a node leaving is never mistaken for a
  // survivor (and a re-add lands on a fresh node, not the one fading away).
  exiting: WeakSet<Element>;
  // a lazy node's last RESOLVED subtree, keyed by the live DOM node it
  // produced — so a changed-arg patch diffs against the tree that was
  // ACTUALLY rendered last time instead of forcing the old thunk again (which
  // would call the producer a second time for an arg it already rendered).
  lazyResolved: WeakMap<Node, Html<Msg>>;
}>;

/** The node's {@link NodeWiring}, created and registered on first use. */
const nodeWiringOf = <Msg>(
  wiring: Wiring<Msg>,
  node: Element,
): NodeWiring<Msg> =>
  pipe(
    fromNullable(wiring.registry.get(node)),
    matchOption(
      (): NodeWiring<Msg> => {
        const created: NodeWiring<Msg> = {
          on: new Map(),
          attached: new Map(),
        };
        wiring.registry.set(node, created);
        return created;
      },
      (existing: NodeWiring<Msg>) => existing,
    ),
  );

/**
 * Wires (or re-points) an event handler on a node. The first time an event is
 * seen the single real listener is attached — it reads the *current* handler
 * from the registry each fire, so later patches only swap the `on` entry.
 */
const setHandler = <Msg>(
  wiring: Wiring<Msg>,
  node: Element,
  event: SoftStr,
  toMsg: EventDecoder<Msg>,
): void => {
  // DOM seam: a live registry entry avoids stale closures and duplicate listeners.
  const nodeWiring = nodeWiringOf(wiring, node);
  if (!nodeWiring.attached.has(event)) {
    const listener: EventListener = (
      domEvent,
    ) => {
      pipe(
        fromNullable(nodeWiring.on.get(event)),
        matchOption(
          () => undefined,
          (current: EventDecoder<Msg>) => {
            if (event === "submit")
              domEvent.preventDefault();
            return pipe(
              current(domEvent),
              matchOption(
                () => undefined,
                wiring.dispatch,
              ),
            );
          },
        ),
      );
    };
    nodeWiring.attached.set(event, listener);
    node.addEventListener(event, listener);
  }
  nodeWiring.on.set(event, toMsg);
};

/**
 * Drops a handler the new tree no longer carries: the `on` entry is removed so
 * the still-attached listener becomes a no-op until (if ever) re-added.
 */
const clearHandler = <Msg>(
  wiring: Wiring<Msg>,
  node: Element,
  event: SoftStr,
): void => {
  nodeWiringOf(wiring, node).on.delete(event);
};

/**
 * Whether a node is a text-entry control whose `value` must be driven as a
 * property (not just an attribute) to stay correct under node reuse.
 * `<select>` is excluded: its value is governed by its `<option>` children,
 * which a parent's attribute pass would set before they exist.
 */
const isValueControl = (
  node: Element,
): node is
  | HTMLInputElement
  | HTMLTextAreaElement =>
  node instanceof HTMLInputElement ||
  node instanceof HTMLTextAreaElement;

/**
 * Reflects `value`/`checked` onto the live DOM *property* of a form control.
 * Under node reuse the attribute and the property diverge once a user edits the
 * field, so a controlled view (`value_(model.draft)`, a conditional `checked`)
 * must drive the property — e.g. so the add form's input actually clears after
 * submit. Narrowed with `instanceof`, never cast.
 */
const syncSetProperty = (
  node: Element,
  name: SoftStr,
  value: SoftStr,
): void => {
  if (name === "value" && isValueControl(node)) {
    if (node.value !== value) {
      node.value = value;
    }
  } else if (
    name === "checked" &&
    node instanceof HTMLInputElement
  ) {
    if (!node.checked) {
      node.checked = true;
    }
  }
};

/** The {@link syncSetProperty} counterpart for a removed `value`/`checked`. */
const syncRemoveProperty = (
  node: Element,
  name: SoftStr,
): void => {
  if (name === "value" && isValueControl(node)) {
    node.value = "";
  } else if (
    name === "checked" &&
    node instanceof HTMLInputElement
  ) {
    node.checked = false;
  }
};

/** Sets a static attribute (unsafe names dropped) and syncs its property. */
const setStaticAttr = (
  node: Element,
  name: SoftStr,
  value: SoftStr,
): void => {
  if (isSafeAttrName(name)) {
    // same URL-scheme guard as SSR (one shared `safeAttrValue`) so a
    // `javascript:` href/src can't execute after the client takes over
    const safe = safeAttrValue(name, value);
    node.setAttribute(name, safe);
    syncSetProperty(node, name, safe);
  }
};

/** Removes a static attribute and resets its property. */
const removeStaticAttr = (
  node: Element,
  name: SoftStr,
): void => {
  if (isSafeAttrName(name)) {
    node.removeAttribute(name);
    syncRemoveProperty(node, name);
  }
};

/** Applies one {@link Attribute} to a freshly created node. */
const applyAttribute =
  <Msg>(wiring: Wiring<Msg>, node: Element) =>
  (attribute: Attribute<Msg>): void => {
    switch (attribute.__tag) {
      case "Attr": {
        const { content } = attribute;
        return setStaticAttr(
          node,
          content.name,
          content.value,
        );
      }
      case "Handler": {
        const { content } = attribute;
        return setHandler(
          wiring,
          node,
          content.event,
          (event) =>
            some(content.toMsg(payloadOf(event))),
        );
      }
      case "EventHandler": {
        const { content } = attribute;
        return setHandler(
          wiring,
          node,
          content.event,
          content.toMsg,
        );
      }
      case "Host":
      case "Anim":
      case "Key": {
        return undefined;
      }
      case "Css": {
        const { content } = attribute;
        return setStaticAttr(
          node,
          "class",
          content.classes,
        );
      }
      default:
        return attribute satisfies never;
    }
  };

/**
 * Folds two {@link Option}s "last-some-wins": a later `none` preserves an earlier
 * `some`. Lets {@link enterOf}/{@link exitOf} collect the enter/exit motion from
 * *any* `Anim` directive in the list — so an element carrying both `fadeIn`
 * (enter-only) and `fadeOut` (exit-only) keeps each channel, instead of a later
 * directive's absent channel clobbering an earlier directive's present one.
 */
const keepSome = <T>(
  previous: Option<T>,
  next: Option<T>,
): Option<T> =>
  matchOption(
    (): Option<T> => previous,
    (value: T): Option<T> => some(value),
  )(next);

/**
 * The enter (node-creation) {@link Motion} carried by an attribute list, if any
 * — the {@link handlersOf} counterpart for the {@link anim$} channel.
 */
const enterOf = <Msg>(
  attributes: ReadonlyArray<Attribute<Msg>>,
): Option<Motion> =>
  attributes.reduce<Option<Motion>>(
    (acc, attribute) => {
      switch (attribute.__tag) {
        case "Attr":
        case "Handler":
        case "EventHandler":
        case "Host":
        case "Css":
        case "Key": {
          return acc;
        }
        case "Anim": {
          const { content } = attribute;
          return keepSome(acc, content.enter);
        }
        default:
          return attribute satisfies never;
      }
    },
    none(),
  );

/** The exit (node-removal) {@link Motion} of an attribute list, if any. */
const exitOf = <Msg>(
  attributes: ReadonlyArray<Attribute<Msg>>,
): Option<Motion> =>
  attributes.reduce<Option<Motion>>(
    (acc, attribute) => {
      switch (attribute.__tag) {
        case "Attr":
        case "Handler":
        case "EventHandler":
        case "Host":
        case "Css":
        case "Key": {
          return acc;
        }
        case "Anim": {
          const { content } = attribute;
          return keepSome(acc, content.exit);
        }
        default:
          return attribute satisfies never;
      }
    },
    none(),
  );

/**
 * The exit {@link Motion} of a vnode — `none` for a text leaf or an element
 * with no exit directive.
 */
const exitMotionOf = <Msg>(
  vnode: Html<Msg>,
): Option<Motion> => {
  switch (vnode.__tag) {
    case "Text":
    case "Raw": {
      return none();
    }
    case "Element": {
      const { content } = vnode;
      return exitOf(content.attributes);
    }
    case "Lazy": {
      const { content } = vnode;
      return exitMotionOf(content.render());
    }
    default:
      return vnode satisfies never;
  }
};

/**
 * Forces a {@link lazy$} node's thunk until the result is no longer lazy — the
 * terminal, actually-diffable subtree a (possibly nested) `lazy(...)` call
 * ultimately stands for. `createNode`/`reconcile` resolve through this
 * (rather than one bare `render()`) so {@link Wiring.lazyResolved} always
 * remembers a terminal node: a one-level resolve of `lazy(outer, x)` that
 * itself returns `lazy(inner, y)` would otherwise get remembered as that
 * still-lazy intermediate, later misrouting a changed-arg diff into a full
 * rebuild instead of an in-place patch.
 */
const resolveLazy = <Msg>(
  vnode: Html<Msg>,
): Html<Msg> => {
  switch (vnode.__tag) {
    case "Text":
    case "Raw":
    case "Element": {
      return vnode;
    }
    case "Lazy": {
      const { content } = vnode;
      return resolveLazy(content.render());
    }
    default:
      return vnode satisfies never;
  }
};

/** The {@link key} carried by an attribute list, if any. */
const keyOf = <Msg>(
  attributes: ReadonlyArray<Attribute<Msg>>,
): Option<SoftStr> =>
  attributes.reduce<Option<SoftStr>>(
    (acc, attribute) => {
      switch (attribute.__tag) {
        case "Attr":
        case "Handler":
        case "EventHandler":
        case "Host":
        case "Anim":
        case "Css": {
          return acc;
        }
        case "Key": {
          const { content } = attribute;
          return some(content.value);
        }
        default:
          return attribute satisfies never;
      }
    },
    none(),
  );

/**
 * The {@link key} of a vnode — `none` for a text leaf or an unkeyed element,
 * and for a {@link lazy$} node only the key it was given (`keyedLazy`):
 * resolving it to read one would force `render()` on every diff, defeating the
 * point of `lazy`. A list of plain `lazy(...)` children therefore reconciles
 * by index ({@link indexPatchChildren}).
 */
const keyOfVnode = <Msg>(
  vnode: Html<Msg>,
): Option<SoftStr> => {
  switch (vnode.__tag) {
    case "Text":
    case "Raw": {
      return none();
    }
    case "Lazy": {
      return fromNullable(vnode.content.key);
    }
    case "Element": {
      const { content } = vnode;
      return keyOf(content.attributes);
    }
    default:
      return vnode satisfies never;
  }
};

/**
 * One {@link Frame} as a WAAPI keyframe — each present property contributed by
 * an {@link Option} spread, so nothing is set unless the frame names it.
 */
const frameToKeyframe = (
  frame: Frame,
): Keyframe => ({
  ...matchOption(
    () => ({}),
    (opacity: Float) => ({
      opacity: opacity.content,
    }),
  )(frame.opacity),
  ...matchOption(
    () => ({}),
    (transform: SoftStr) => ({ transform }),
  )(frame.transform),
});

/** A {@link Motion}'s two endpoints as WAAPI keyframes. */
const framesOf = (
  motion: Motion,
): ReadonlyArray<Keyframe> => [
  frameToKeyframe(motion.from),
  frameToKeyframe(motion.to),
];

/**
 * A {@link Motion}'s timing as WAAPI options (end state retained). With a delay,
 * `fill: "both"` holds the `from` frame through the wait (a held survivor), then
 * settles on the end state; with no delay, plain `forwards`.
 */
const optsOf = (
  motion: Motion,
): KeyframeAnimationOptions =>
  motion.delayMs !== undefined &&
  motion.delayMs > 0
    ? {
        duration: motion.durationMs,
        easing: motion.easing,
        delay: motion.delayMs,
        fill: "both",
      }
    : {
        duration: motion.durationMs,
        easing: motion.easing,
        fill: "forwards",
      };

/**
 * Whether the user has asked to reduce motion (WCAG 2.2 AA). A missing
 * `matchMedia` reads as "motion allowed".
 */
const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === "function" &&
  window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

/**
 * Plays a {@link Motion} on a node, resolving when it finishes — the renderer's
 * one animation seam. The default {@link waapiPlay} drives the Web Animations
 * API; {@link makeRenderer} accepts an alternative so a WAAPI-less test DOM can
 * inject a controllable stand-in.
 */
export type Play = (
  node: Element,
  motion: Motion,
) => Promise<void>;

/**
 * The default {@link Play}: feature-detects WAAPI and honours reduced-motion, so
 * it no-ops gracefully (a resolved promise, nothing animated) when motion is
 * unavailable or unwanted, and otherwise GPU-composites the tween.
 */
export const waapiPlay: Play = (node, motion) =>
  typeof node.animate === "function" &&
  !prefersReducedMotion()
    ? node
        .animate(
          [...framesOf(motion)],
          optsOf(motion),
        )
        .finished.then(
          () => undefined,
          () => undefined,
        )
    : Promise.resolve();

const SVG_NS = "http://www.w3.org/2000/svg";
const HTML_NS = "http://www.w3.org/1999/xhtml";

/** SVG descendants inherit their namespace, except inside foreignObject. */
const isSvg = (
  tag: SoftStr,
  parent?: Node,
): boolean =>
  tag === "svg" ||
  (parent instanceof Element &&
    parent.namespaceURI === SVG_NS &&
    parent.localName !== "foreignObject");

const createElementFor = (
  tag: SoftStr,
  parent?: Node,
): Element =>
  isSvg(tag, parent)
    ? document.createElementNS(SVG_NS, tag)
    : document.createElement(tag);

/** A user edit can change live properties without changing any attributes. */
const syncControlled = (
  node: Element,
  attributes: ReadonlyMap<SoftStr, SoftStr>,
): void => {
  if (
    node instanceof HTMLInputElement &&
    (node.type === "checkbox" ||
      node.type === "radio") &&
    node.checked !== attributes.has("checked")
  )
    node.checked = attributes.has("checked");

  const value = attributes.get("value");
  if (
    value !== undefined &&
    isValueControl(node) &&
    node.value !== value
  )
    node.value = value;

  if (
    node instanceof HTMLDetailsElement &&
    attributes.has("data-plgg-controlled-open") &&
    node.open !== attributes.has("open")
  )
    node.open = attributes.has("open");
};

/** Apply the single-select model after the options exist. The selected
 * default also governs native form.reset(). Missing choices follow HTML's
 * first enabled option rule for a single-line select. */
const syncSelect = (node: Element): void => {
  if (
    node.tagName !== "SELECT" ||
    typeof HTMLSelectElement === "undefined" ||
    !(node instanceof HTMLSelectElement) ||
    node.multiple
  )
    return;
  const value = node.getAttribute("value");
  if (value === null) return;
  if (!node.options) {
    node.value = value;
    return;
  }
  const options = Array.from(node.options);
  const index = options.findIndex(
    (option) => option.value === value,
  );
  options.forEach((option, i) => {
    if (option.defaultSelected !== (i === index))
      option.defaultSelected = i === index;
  });
  const selection =
    index < 0 && node.size <= 1
      ? options.findIndex(
          (option) =>
            !option.disabled &&
            !option.closest("optgroup[disabled]"),
        )
      : index;
  if (node.selectedIndex !== selection)
    node.selectedIndex = selection;
};

/**
 * Builds a fresh DOM node from an {@link Html} tree — text becomes a `Text`
 * node, an element a created node with safe attributes, wired handlers, and
 * appended children. Used on first paint and whenever a node must be replaced.
 */
export const createNode =
  <Msg>(wiring: Wiring<Msg>, enter = true) =>
  (node: Html<Msg>, parent?: Node): Node => {
    switch (node.__tag) {
      case "Text": {
        const { content } = node;
        return document.createTextNode(
          content.value,
        );
      }
      case "Raw": {
        const { content } = node;

        // confined DOM seam: a raw passthrough parses
        // its trusted html into a single wrapper whose
        // box is elided (`display:contents`), so the
        // author's markup lays out as if unwrapped. The
        // 1:1 vnode→Node mapping needs one node; SSR
        // (`renderToString`) emits the same html with no
        // wrapper. The Markdown default path never
        // produces a Raw node, so this stays a
        // trusted-content-only seam.
        const holder =
          document.createElement("span");
        holder.style.display = "contents";
        holder.innerHTML = content.html;
        return holder;
      }
      case "Element": {
        const { content } = node;

        const el = createElementFor(
          content.tag,
          parent,
        );
        content.attributes.forEach(
          applyAttribute(wiring, el),
        );
        // remember the node's key (if any) for the keyed child reconcile
        pipe(
          keyOf(content.attributes),
          matchOption(
            (): void => undefined,
            (k: SoftStr): void => {
              wiring.keyed.set(el, k);
            },
          ),
        );
        pipe(
          hostOf(content.attributes),
          matchOption(
            () =>
              content.children.forEach((child) =>
                el.appendChild(
                  createNode(wiring, enter)(
                    child,
                    el,
                  ),
                ),
              ),
            (lifecycle: HostLifecycle<Msg>) => {
              wiring.pendingHosts.set(
                el,
                lifecycle,
              );
            },
          ),
        );
        // confined DOM seam: play the enter motion on the freshly built node
        // (a no-op when none is declared or motion is unavailable). Fire and
        // forget — the Model is uninvolved.
        if (enter)
          pipe(
            enterOf(content.attributes),
            matchOption(
              (): void => undefined,
              (motion: Motion): void => {
                void wiring.play(el, motion);
              },
            ),
          );
        syncControlled(
          el,
          staticAttrsOf(content.attributes),
        );
        syncSelect(el);
        return el;
      }
      case "Lazy": {
        const { content } = node;

        const resolved = resolveLazy(
          content.render(),
        );
        const result = createNode(wiring, enter)(
          resolved,
          parent,
        );
        wiring.lazyResolved.set(result, resolved);
        return result;
      }
      default:
        return node satisfies never;
    }
  };

/** The static attributes of an attribute list, as a `name → value` map. */
const staticAttrsOf = <Msg>(
  attributes: ReadonlyArray<Attribute<Msg>>,
): Map<SoftStr, SoftStr> =>
  attributes.reduce((acc, attribute) => {
    switch (attribute.__tag) {
      case "Attr": {
        const { content } = attribute;
        return acc.set(
          content.name,
          content.value,
        );
      }
      case "Handler":
      case "EventHandler":
      case "Host":
      case "Anim":
      case "Key": {
        return acc;
      }
      case "Css": {
        const { content } = attribute;
        return acc.set("class", content.classes);
      }
      default:
        return attribute satisfies never;
    }
  }, new Map<SoftStr, SoftStr>());

/** The handlers of an attribute list, as an `event → toMsg` map. */
const handlersOf = <Msg>(
  attributes: ReadonlyArray<Attribute<Msg>>,
): Map<SoftStr, EventDecoder<Msg>> =>
  attributes.reduce((acc, attribute) => {
    switch (attribute.__tag) {
      case "Attr":
      case "Anim":
      case "Css":
      case "Key":
      case "Host": {
        return acc;
      }
      case "Handler": {
        const { content } = attribute;
        return acc.set(content.event, (event) =>
          some(content.toMsg(payloadOf(event))),
        );
      }
      case "EventHandler": {
        const { content } = attribute;
        return acc.set(
          content.event,
          content.toMsg,
        );
      }
      default:
        return attribute satisfies never;
    }
  }, new Map<SoftStr, EventDecoder<Msg>>());

/** The last host directive owns all children; attributes remain renderer-owned. */
const hostOf = <Msg>(
  attributes: ReadonlyArray<Attribute<Msg>>,
): Option<HostLifecycle<Msg>> =>
  attributes.reduce<Option<HostLifecycle<Msg>>>(
    (acc, attribute) => {
      switch (attribute.__tag) {
        case "Attr":
        case "Handler":
        case "EventHandler":
        case "Anim":
        case "Css":
        case "Key": {
          return acc;
        }
        case "Host": {
          const { content } = attribute;
          return some(content);
        }
        default:
          return attribute satisfies never;
      }
    },
    none(),
  );

/** DOM teardown seam: even detached/animated subtrees release listeners once. */
const disposeTree = <Msg>(
  wiring: Wiring<Msg>,
  node: Node,
): void => {
  if (node instanceof Element) {
    wiring.pendingHosts.delete(node);
    pipe(
      fromNullable(wiring.hosts.get(node)),
      matchOption(
        () => undefined,
        (host: MountedHost) => {
          wiring.hosts.delete(node);
          host.cleanup();
        },
      ),
    );
    pipe(
      fromNullable(wiring.registry.get(node)),
      matchOption(
        () => undefined,
        (registry: NodeWiring<Msg>) => {
          registry.on.clear();
          registry.attached.forEach(
            (listener, event) =>
              node.removeEventListener(
                event,
                listener,
              ),
          );
          wiring.registry.delete(node);
        },
      ),
    );
    Array.from(node.childNodes).forEach((child) =>
      disposeTree(wiring, child),
    );
  }
};
const flushHosts = <Msg>(
  wiring: Wiring<Msg>,
): void => {
  const pending = Array.from(wiring.pendingHosts);
  wiring.pendingHosts.clear();
  pending.forEach(([node, lifecycle]) =>
    pipe(
      fromNullable(wiring.hosts.get(node)),
      matchOption(
        () => {
          wiring.hosts.set(node, {
            cleanup: lifecycle.mount(
              node,
              wiring.dispatch,
            ),
          });
        },
        () =>
          lifecycle.update(node, wiring.dispatch),
      ),
    ),
  );
};

/** Patches a reused element's attributes: add/change, remove, re-point. */
const patchAttributes =
  <Msg>(wiring: Wiring<Msg>) =>
  (
    node: Element,
    oldAttributes: ReadonlyArray<Attribute<Msg>>,
    newAttributes: ReadonlyArray<Attribute<Msg>>,
  ): ReadonlyMap<SoftStr, SoftStr> => {
    const oldStatic = staticAttrsOf(
      oldAttributes,
    );
    const newStatic = staticAttrsOf(
      newAttributes,
    );
    newStatic.forEach((value, name) => {
      if (oldStatic.get(name) !== value) {
        setStaticAttr(node, name, value);
      }
    });
    oldStatic.forEach((_value, name) => {
      if (!newStatic.has(name)) {
        removeStaticAttr(node, name);
      }
    });
    const newHandlers = handlersOf(newAttributes);
    const oldHandlers = handlersOf(oldAttributes);
    newHandlers.forEach((toMsg, event) =>
      setHandler(wiring, node, event, toMsg),
    );
    oldHandlers.forEach((_toMsg, event) => {
      if (!newHandlers.has(event)) {
        clearHandler(wiring, node, event);
      }
    });
    return newStatic;
  };

/** Patches a reused element in place: its attributes, then its children. */
const patchElement =
  <Msg>(wiring: Wiring<Msg>) =>
  (
    node: Element,
    oldContent: ElementContent<Msg>,
    newContent: ElementContent<Msg>,
  ): void => {
    const newStatic = patchAttributes(wiring)(
      node,
      oldContent.attributes,
      newContent.attributes,
    );
    pipe(
      keyOf(newContent.attributes),
      matchOption(
        () => {
          wiring.keyed.delete(node);
        },
        (k: SoftStr) => {
          wiring.keyed.set(node, k);
        },
      ),
    );
    const oldHost = hostOf(oldContent.attributes),
      newHost = hostOf(newContent.attributes);
    const reset = (): void => {
      disposeTree(wiring, node);
      node.replaceChildren();
      newContent.attributes.forEach(
        applyAttribute(wiring, node),
      );
    };
    pipe(
      newHost,
      matchOption(
        () =>
          pipe(
            oldHost,
            matchOption(
              () =>
                patchChildren(wiring)(
                  node,
                  oldContent.children,
                  newContent.children,
                ),
              () => {
                reset();
                patchChildren(wiring)(
                  node,
                  [],
                  newContent.children,
                );
              },
            ),
          ),
        (lifecycle: HostLifecycle<Msg>) => {
          const oldKey = keyOf(
              oldContent.attributes,
            ),
            newKey = keyOf(newContent.attributes);
          if (
            !isSome(oldHost) ||
            !isSome(oldKey) ||
            !isSome(newKey) ||
            oldKey.content !== newKey.content
          )
            reset();
          wiring.pendingHosts.set(
            node,
            lifecycle,
          );
        },
      ),
    );
    syncControlled(node, newStatic);
    syncSelect(node);
  };

/**
 * Reconciles `newVnode` against `oldVnode` at one DOM slot, returning the node
 * now occupying it (`domNode` reused in place, or a freshly built
 * replacement — the {@link patchKeyed} counterpart, which already returns its
 * slot's node for the same reason: a {@link lazy$} patch needs to know which
 * node to remember a resolved subtree against). A node is reused (the
 * focus/selection/scroll-preserving path) only when its kind and — for
 * elements — its tag match, *and* the live DOM node still has that shape;
 * otherwise the whole node is swapped. The `instanceof` guards make the swap
 * the safe fallback if the DOM has drifted from the old vnode. The client
 * counterpart to the SSR fold — same tree, incremental target.
 */
export const reconcile =
  <Msg>(wiring: Wiring<Msg>) =>
  (
    parent: Node,
    domNode: ChildNode,
    oldVnode: Html<Msg>,
    newVnode: Html<Msg>,
  ): Node => {
    const replace = (): Node => {
      const fresh = createNode(wiring)(
        newVnode,
        parent,
      );
      disposeTree(wiring, domNode);
      parent.replaceChild(fresh, domNode);
      return fresh;
    };
    switch (newVnode.__tag) {
      case "Text": {
        const { content } = newVnode;
        switch (oldVnode.__tag) {
          case "Text": {
            // `CharacterData` (not `Text`) — `Text extends CharacterData`
            // and exposes the writable `.data`; the test DOM brands text
            // nodes as `CharacterData`, so this is the reliable guard
            if (
              domNode instanceof CharacterData
            ) {
              // reuse the text node — touch data only when it changed
              if (
                domNode.data !== content.value
              ) {
                domNode.data = content.value;
              }
              return domNode;
            }
            return replace();
          }
          case "Element":
          case "Raw":
          case "Lazy": {
            return replace();
          }
          default:
            return oldVnode satisfies never;
        }
      }
      case "Element": {
        const { content: newContent } = newVnode;
        switch (oldVnode.__tag) {
          case "Element": {
            const { content: oldContent } =
              oldVnode;

            if (
              domNode instanceof Element &&
              oldContent.tag === newContent.tag
            ) {
              patchElement(wiring)(
                domNode,
                oldContent,
                newContent,
              );
              return domNode;
            }
            return replace();
          }
          case "Text":
          case "Raw":
          case "Lazy": {
            return replace();
          }
          default:
            return oldVnode satisfies never;
        }
      }
      case "Raw": {
        return replace();
      }
      case "Lazy": {
        const { content: newContent } = newVnode;

        // resolves ONLY the new side, diffs it against `old`, then
        // remembers the result for the NEXT changed-arg patch — shared by
        // every "old wasn't an unchanged-arg lazy" branch below.
        const resolveAndReconcile = (
          old: Html<Msg>,
        ): Node => {
          const newResolved = resolveLazy(
            newContent.render(),
          );
          const result = reconcile(wiring)(
            parent,
            domNode,
            old,
            newResolved,
          );
          wiring.lazyResolved.set(
            result,
            newResolved,
          );
          return result;
        };
        switch (oldVnode.__tag) {
          case "Lazy": {
            const { content: oldContent } =
              oldVnode;
            return oldContent.fn ===
              newContent.fn &&
              oldContent.arg === newContent.arg &&
              oldContent.messageMaps.length ===
                newContent.messageMaps.length &&
              oldContent.messageMaps.every(
                (f, i) =>
                  f === newContent.messageMaps[i],
              )
              ? domNode
              : resolveAndReconcile(
                  pipe(
                    fromNullable(
                      wiring.lazyResolved.get(
                        domNode,
                      ),
                    ),
                    matchOption(
                      (): Html<Msg> =>
                        resolveLazy(
                          oldContent.render(),
                        ),
                      (
                        cached: Html<Msg>,
                      ): Html<Msg> => cached,
                    ),
                  ),
                );
          }
          case "Text":
          case "Element":
          case "Raw": {
            return resolveAndReconcile(oldVnode);
          }
          default:
            return oldVnode satisfies never;
        }
      }
      default:
        return newVnode satisfies never;
    }
  };

/**
 * Index-based child reconcile: pair `new[i]` with the DOM node and old vnode at
 * `i`, append when the slot is new, then drop any surplus trailing nodes. The
 * fallback path for unkeyed children (a static-shape list — a toolbar, a form);
 * a list whose every child carries a {@link key} takes {@link keyedPatchChildren}
 * instead, which reuses by identity (correct under reorder/insert/delete).
 */
const indexPatchChildren =
  <Msg>(wiring: Wiring<Msg>) =>
  (
    parent: Node,
    oldChildren: ReadonlyArray<Html<Msg>>,
    newChildren: ReadonlyArray<Html<Msg>>,
  ): void => {
    newChildren.forEach((child, index) =>
      pipe(
        fromNullable(
          parent.childNodes.item(index),
        ),
        matchOption(
          () => {
            parent.appendChild(
              createNode(wiring)(child, parent),
            );
          },
          (domNode: ChildNode) =>
            pipe(
              fromNullable(oldChildren[index]),
              matchOption(
                () => {
                  parent.appendChild(
                    createNode(wiring)(
                      child,
                      parent,
                    ),
                  );
                },
                (oldChild: Html<Msg>) => {
                  reconcile(wiring)(
                    parent,
                    domNode,
                    oldChild,
                    child,
                  );
                },
              ),
            ),
        ),
      ),
    );
    Array.from(parent.childNodes)
      .slice(newChildren.length)
      .forEach((surplus, offset) => {
        if (surplus instanceof Element) {
          pipe(
            chainOption(exitMotionOf)(
              fromNullable(
                oldChildren[
                  newChildren.length + offset
                ],
              ),
            ),
            matchOption(
              (): void => {
                disposeTree(wiring, surplus);
                surplus.remove();
              },
              (motion: Motion): void => {
                // confined DOM seam: hold the node until its exit motion
                // ends, then detach (`remove` tolerates concurrent churn).
                disposeTree(wiring, surplus);
                void wiring
                  .play(surplus, motion)
                  .then(() => {
                    surplus.remove();
                  });
              },
            ),
          );
        } else {
          disposeTree(wiring, surplus);
          surplus.remove();
        }
      });
  };

/** How long a FLIP move glides; eased to match the enter/exit curves. */
const FLIP_DURATION_MS = 200;

/**
 * The FLIP {@link Motion} for a node that moved `(dx, dy)` from its old box: it
 * starts at the inverse offset and tweens to identity, so the node *appears* to
 * glide from where it was to where it now is. Touches transform only (opacity
 * left to any enter/exit), so it composites on the GPU like the rest.
 */
const flipMotion = (
  dx: number,
  dy: number,
  delayMs: number,
): Motion => ({
  from: {
    opacity: none(),
    transform: some(
      `translate(${dx}px, ${dy}px)`,
    ),
  },
  to: {
    opacity: none(),
    transform: some("translate(0px, 0px)"),
  },
  durationMs: FLIP_DURATION_MS,
  easing: easeInOut,
  // when a row is leaving, hold survivors at their old box until it has faded,
  // then slide — so they never glide over the still-visible deleted row.
  delayMs,
});

/**
 * Lifts an exiting node *out of flow* so its in-flow followers immediately take
 * its space — which the survivor FLIP then animates into, so the row fades in
 * place (no squish) while the others slide up. Pinned with `box-sizing:
 * border-box` at its current offset box, so `width`/`height` set to the
 * border-box `offset*` values keep it visually put with no padding jump (the
 * defect that sank the earlier out-of-flow attempt). The parent is made a
 * positioning context if it is `static`. Narrowed to `HTMLElement` — never cast.
 */
const takeOutOfFlow = (node: Element): void => {
  if (!(node instanceof HTMLElement)) {
    return;
  }
  const parent = node.parentElement;
  if (
    parent instanceof HTMLElement &&
    window.getComputedStyle(parent).position ===
      "static"
  ) {
    parent.style.position = "relative";
  }
  const top = node.offsetTop;
  const left = node.offsetLeft;
  const width = node.offsetWidth;
  const height = node.offsetHeight;
  node.style.boxSizing = "border-box";
  node.style.position = "absolute";
  node.style.margin = "0";
  node.style.top = `${top}px`;
  node.style.left = `${left}px`;
  node.style.width = `${width}px`;
  node.style.height = `${height}px`;
  node.style.pointerEvents = "none";
};

/**
 * Animates a parent's height from `fromH` to its current (post-removal) height,
 * so the container's bottom edge closes smoothly instead of snapping when a row
 * leaves the flow (incl. deleting the last row). No `fill`, so height reverts to
 * `auto` once done — and the natural height already equals the target, so there
 * is no end jump. `overflow: hidden` is restored after. A confined DOM seam:
 * feature-detects WAAPI and honours reduced-motion.
 */
const animateParentHeight = (
  parent: Node,
  fromH: number,
  durationMs: number,
  delayMs: number,
): void => {
  if (
    parent instanceof HTMLElement &&
    typeof parent.animate === "function" &&
    !prefersReducedMotion()
  ) {
    const toH =
      parent.getBoundingClientRect().height;
    if (toH === fromH) {
      return;
    }
    const prevOverflow = parent.style.overflow;
    parent.style.overflow = "hidden";
    const restore = (): void => {
      parent.style.overflow = prevOverflow;
    };
    void parent
      .animate(
        [
          { height: `${fromH}px` },
          { height: `${toH}px` },
        ],
        {
          duration: durationMs,
          delay: delayMs,
          // hold the old height during the fade, then ease shut
          easing: easeOut,
          fill: "both",
        },
      )
      .finished.then(restore, restore);
  }
};

/**
 * Removes a keyed node the new tree dropped, returning the exit's duration (0
 * when none) so the caller can size the container's height close. With no exit
 * motion it detaches at once; with one it is marked exiting, lifted out of flow
 * ({@link takeOutOfFlow}) so its in-flow followers immediately close up — which
 * the survivor FLIP animates as a slide — while its declared opacity/transform
 * exit fades it in place through the {@link Play} seam. Detaches when the exit
 * finishes; removal is gated on the injectable `Play` (testable).
 */
const playKeyedExit = <Msg>(
  wiring: Wiring<Msg>,
  node: Element,
  motionOpt: Option<Motion>,
): number =>
  matchOption(
    (): number => {
      disposeTree(wiring, node);
      node.remove();
      return 0;
    },
    (motion: Motion): number => {
      disposeTree(wiring, node);
      wiring.exiting.add(node);
      // confined DOM seam: out of flow so survivors take the space (and FLIP
      // into it), then fade in place via the seam; detach when the fade ends
      takeOutOfFlow(node);
      void wiring.play(node, motion).then(() => {
        node.remove();
      });
      return motion.durationMs;
    },
  )(motionOpt);

/**
 * Patches a reused keyed node in place and returns the resulting node: same node
 * when its kind/tag still match (the focus-preserving reuse), a freshly built
 * replacement otherwise. The {@link reconcile} counterpart that *returns* the
 * node, so {@link keyedPatchChildren} can then position it.
 */
const patchKeyed =
  <Msg>(wiring: Wiring<Msg>) =>
  (
    parent: Node,
    node: Element,
    oldVnode: Html<Msg>,
    newVnode: Html<Msg>,
  ): Node => {
    const replace = (): Node => {
      const fresh = createNode(wiring)(
        newVnode,
        parent,
      );
      disposeTree(wiring, node);
      parent.replaceChild(fresh, node);
      return fresh;
    };
    switch (newVnode.__tag) {
      case "Text":
      case "Raw": {
        return replace();
      }
      case "Lazy": {
        return reconcile(wiring)(
          parent,
          node,
          oldVnode,
          newVnode,
        );
      }
      case "Element": {
        const { content: newContent } = newVnode;
        switch (oldVnode.__tag) {
          case "Text":
          case "Raw":
          case "Lazy": {
            return replace();
          }
          case "Element": {
            const { content: oldContent } =
              oldVnode;

            if (
              oldContent.tag === newContent.tag
            ) {
              patchElement(wiring)(
                node,
                oldContent,
                newContent,
              );
              return node;
            }
            return replace();
          }
          default:
            return oldVnode satisfies never;
        }
      }
      default:
        return newVnode satisfies never;
    }
  };

/**
 * Keyed child reconcile — the smooth path. Matches each new child to its old
 * self by {@link key} (not by index): the genuinely new ones are created (enter
 * motion fires), the genuinely gone ones fade + collapse and detach
 * ({@link playKeyedExit}), and survivors that change position in the *synchronous*
 * reorder FLIP from their old box to the new one. Deleting a middle item fades
 * and collapses *that* row while the rest slide up by natural layout reflow (the
 * collapse), and a reorder glides the moved rows (FLIP) — the fix for the index
 * path's "wrong element fades, the rest snap".
 */
const keyedPatchChildren =
  <Msg>(wiring: Wiring<Msg>) =>
  (
    parent: Node,
    oldChildren: ReadonlyArray<Html<Msg>>,
    newChildren: ReadonlyArray<Html<Msg>>,
  ): void => {
    // old vnode by key (to diff a reused node against), live DOM node by key
    // (skipping nodes mid-exit), and the set of keys the new tree keeps.
    const oldByKey = new Map<
      SoftStr,
      Html<Msg>
    >();
    oldChildren.forEach((child) =>
      matchOption(
        (): void => undefined,
        (k: SoftStr): void => {
          oldByKey.set(k, child);
        },
      )(keyOfVnode(child)),
    );
    const domByKey = new Map<SoftStr, Element>();
    Array.from(parent.childNodes).forEach(
      (domChild) => {
        if (
          domChild instanceof Element &&
          !wiring.exiting.has(domChild)
        ) {
          matchOption(
            (): void => undefined,
            (k: SoftStr): void => {
              // A lazy result may carry a DOM key without a keyed old vnode.
              if (oldByKey.has(k)) {
                domByKey.set(k, domChild);
              }
            },
          )(
            fromNullable(
              wiring.keyed.get(domChild),
            ),
          );
        }
      },
    );
    const ownedNodes = new Set(domByKey.values());
    const newKeys = new Set<SoftStr>();
    newChildren.forEach((child) =>
      matchOption(
        (): void => undefined,
        (k: SoftStr): void => {
          newKeys.add(k);
        },
      )(keyOfVnode(child)),
    );

    // FLIP step 1: snapshot every survivor's box before any mutation.
    const firstRects = new Map<
      Element,
      DOMRect
    >();
    const move =
      parent instanceof Element &&
      parent.hasAttribute(
        "data-plgg-animate-moves",
      );
    if (move)
      domByKey.forEach((node, k) => {
        if (newKeys.has(k)) {
          firstRects.set(
            node,
            node.getBoundingClientRect(),
          );
        }
      });
    // the parent's height before any exit, to close it down smoothly after.
    const firstParentHeight =
      move && parent instanceof HTMLElement
        ? parent.getBoundingClientRect().height
        : 0;

    // DOM teardown seam: only nodes owned by keyed old vnodes are reusable.
    // Retire unkeyed/lazy results before positioning survivors, but keep
    // already-exiting keyed nodes in place until their motion completes.
    Array.from(parent.childNodes).forEach(
      (node) => {
        if (
          node instanceof Element &&
          (wiring.exiting.has(node) ||
            ownedNodes.has(node))
        ) {
          return;
        }
        disposeTree(wiring, node);
        node.remove();
      },
    );

    // exits first (out of flow), so the layout has already closed when the
    // survivors are measured below — they then FLIP from old box to new (slide).
    let exitDuration = 0;
    domByKey.forEach((node, k) => {
      if (!newKeys.has(k)) {
        exitDuration = Math.max(
          exitDuration,
          playKeyedExit(
            wiring,
            node,
            chainOption(exitMotionOf)(
              fromNullable(oldByKey.get(k)),
            ),
          ),
        );
      }
    });

    // reuse-or-create each new child's node, in new order.
    const finalNodes: ReadonlyArray<Node> =
      newChildren.map((child) =>
        matchOption(
          (): Node =>
            createNode(wiring)(child, parent),
          (k: SoftStr): Node =>
            matchOption(
              (): Node =>
                createNode(wiring)(child, parent),
              (node: Element): Node =>
                matchOption(
                  (): Node =>
                    createNode(wiring)(
                      child,
                      parent,
                    ),
                  (oldVnode: Html<Msg>): Node =>
                    patchKeyed(wiring)(
                      parent,
                      node,
                      oldVnode,
                      child,
                    ),
                )(fromNullable(oldByKey.get(k))),
            )(fromNullable(domByKey.get(k))),
        )(keyOfVnode(child)),
      );

    // position the survivors/new nodes in order, leaving exiting nodes WHERE
    // THEY ARE: they collapse in flow, so displacing them (the old walk made
    // survivors leapfrog over them, teleporting the dying row to the bottom)
    // would break the very motion the collapse provides. The anchor walk skips
    // mid-exit siblings instead of inserting in front of them.
    const pastExiting = (
      from: Node | null,
    ): Node | null => {
      let cursor = from;
      while (
        cursor instanceof Element &&
        wiring.exiting.has(cursor)
      ) {
        cursor = cursor.nextSibling;
      }
      return cursor;
    };
    const focused = finalNodes.find(
      (node) =>
        node instanceof Element &&
        node.contains(document.activeElement),
    );
    let anchor: Node | null = pastExiting(
      parent.firstChild,
    );
    finalNodes.forEach((node) => {
      // Walk unchanged predecessors/exits in place. If focus must move in the
      // logical order, defer the displaced siblings instead of detaching it.
      if (node === anchor || node === focused) {
        anchor = pastExiting(node.nextSibling);
      } else parent.insertBefore(node, anchor);
    });
    // FLIP step 2: glide each survivor from its old box to its new one. When a
    // row is leaving, the slide is delayed by its fade so survivors hold their
    // old spots first, then slide into the cleared space (never over the row).
    firstRects.forEach((first, node) => {
      const last = node.getBoundingClientRect();
      const dx = first.left - last.left;
      const dy = first.top - last.top;
      if (dx !== 0 || dy !== 0) {
        void wiring.play(
          node,
          flipMotion(dx, dy, exitDuration),
        );
      }
    });

    // close the container's height to its new (smaller) layout — also after the
    // fade — so the bottom edge holds, then eases shut as the survivors slide,
    // instead of snapping when the exiting row(s) left the flow.
    if (move && exitDuration > 0) {
      animateParentHeight(
        parent,
        firstParentHeight,
        FLIP_DURATION_MS,
        exitDuration,
      );
    }
  };

/** Whether a children list is non-empty and keyed throughout. */
const allKeyed = <Msg>(
  children: ReadonlyArray<Html<Msg>>,
): boolean =>
  children.length > 0 &&
  children.every((child) =>
    matchOption(
      (): boolean => false,
      (): boolean => true,
    )(keyOfVnode(child)),
  );

/**
 * Reconciles a parent's children: the {@link keyedPatchChildren} identity path
 * when every new child carries a {@link key} — or when a fully-keyed list
 * *empties*, so the last row still exits through the keyed fade + collapse
 * rather than the index path's bare surplus removal (which would snap its
 * footprint away on detach). Else the {@link indexPatchChildren} positional
 * fallback. Keying is thus opt-in per list — exactly the lists that
 * reorder/insert/delete (and want smooth motion) ask for it.
 */
const patchChildren =
  <Msg>(wiring: Wiring<Msg>) =>
  (
    parent: Node,
    oldChildren: ReadonlyArray<Html<Msg>>,
    newChildren: ReadonlyArray<Html<Msg>>,
  ): void =>
    allKeyed(newChildren) ||
    (newChildren.length === 0 &&
      allKeyed(oldChildren))
      ? keyedPatchChildren(wiring)(
          parent,
          oldChildren,
          newChildren,
        )
      : indexPatchChildren(wiring)(
          parent,
          oldChildren,
          newChildren,
        );

/** Adopts a single SSR slot and returns its live node for the next sibling walk. */
const hydrateNode =
  <Msg>(wiring: Wiring<Msg>, enter: boolean) =>
  (
    parent: Element,
    dom: ChildNode | null,
    next: Html<Msg>,
    textMayContinue: boolean,
  ): Node => {
    // DOM seam: keep the cursor on live siblings when a slot is rebuilt.
    const fresh = (): Node => {
      const node = createNode(wiring, enter)(
        next,
        parent,
      );
      if (dom === null) parent.appendChild(node);
      else parent.replaceChild(node, dom);
      return node;
    };
    switch (next.__tag) {
      case "Text": {
        const value = next.content.value;
        if (
          dom instanceof CharacterData &&
          dom.nodeType === 3
        ) {
          if (dom.data === value) return dom;
          if (value === "")
            return parent.insertBefore(
              document.createTextNode(""),
              dom,
            );
          // The HTML parser coalesces adjacent text nodes.
          if (
            textMayContinue &&
            dom.data.startsWith(value)
          )
            parent.insertBefore(
              document.createTextNode(
                dom.data.slice(value.length),
              ),
              dom.nextSibling,
            );
          dom.data = value;
          return dom;
        }
        return value === ""
          ? parent.insertBefore(
              document.createTextNode(""),
              dom,
            )
          : fresh();
      }
      case "Raw":
        return fresh();
      case "Lazy": {
        const resolved = resolveLazy(
          next.content.render(),
        );
        const node = hydrateNode(wiring, enter)(
          parent,
          dom,
          resolved,
          textMayContinue,
        );
        wiring.lazyResolved.set(node, resolved);
        return node;
      }
      case "Element": {
        const { tag, attributes, children } =
          next.content;
        const svg = isSvg(tag, parent);
        if (
          !(dom instanceof Element) ||
          dom.localName !==
            (svg ? tag : tag.toLowerCase()) ||
          dom.namespaceURI !==
            (svg ? SVG_NS : HTML_NS)
        )
          return fresh();

        const statics = staticAttrsOf(attributes);
        dom
          .getAttributeNames()
          .forEach((name) => {
            if (
              !isSafeAttrName(name) ||
              (!statics.has(name) &&
                !(
                  name === "open" &&
                  dom instanceof
                    HTMLDetailsElement &&
                  !statics.has(
                    "data-plgg-controlled-open",
                  )
                ))
            )
              dom.removeAttribute(name);
          });
        statics.forEach((value, name) => {
          if (
            dom.getAttribute(name) !==
            safeAttrValue(name, value)
          )
            setStaticAttr(dom, name, value);
        });
        handlersOf(attributes).forEach(
          (toMsg, event) =>
            setHandler(wiring, dom, event, toMsg),
        );
        const key = keyOf(attributes);
        if (isSome(key))
          wiring.keyed.set(dom, key.content);

        const host = hostOf(attributes);
        if (isSome(host))
          wiring.pendingHosts.set(
            dom,
            host.content,
          );
        else
          hydrateChildren(wiring, enter)(
            dom,
            children,
          );

        syncControlled(dom, statics);
        syncSelect(dom);
        return dom;
      }
      default:
        return next satisfies never;
    }
  };

const hydrateChildren =
  <Msg>(wiring: Wiring<Msg>, enter: boolean) =>
  (
    parent: Element,
    children: ReadonlyArray<Html<Msg>>,
  ): void => {
    // DOM seam: the cursor follows each adopted or freshly inserted node.
    let cursor = parent.firstChild;
    const keyed = new Map<string, Element>();
    for (const node of Array.from(parent.children)) {
      const key = node.getAttribute(hydrationKeyAttribute);
      if (key !== null && !keyed.has(key)) keyed.set(key, node);
    }
    const useKeys = keyed.size > 0;
    const focused = useKeys ? parent.ownerDocument?.activeElement : null;
    const move = (node: ChildNode): void => {
      if (typeof parent.moveBefore === "function") parent.moveBefore(node, cursor);
      else parent.insertBefore(node, cursor);
    };
    children.forEach((child, index) => {
      const following = children[index + 1];
      if (useKeys) {
        const key = keyOfVnode(child);
        if (isSome(key)) {
          const previous = keyed.get(key.content);
          keyed.delete(key.content);
          if (!previous) {
            parent.insertBefore(createNode(wiring, enter)(child, parent), cursor);
            return;
          }
          if (previous !== cursor) move(previous);
          cursor = previous;
        } else if (cursor instanceof Element && cursor.hasAttribute(hydrationKeyAttribute)) {
          let unkeyed: ChildNode | null = cursor.nextSibling;
          while (unkeyed instanceof Element && unkeyed.hasAttribute(hydrationKeyAttribute)) {
            unkeyed = unkeyed.nextSibling;
          }
          if (unkeyed === null) {
            parent.insertBefore(createNode(wiring, enter)(child, parent), cursor);
            return;
          }
          move(unkeyed);
          cursor = unkeyed;
        }
      }
      cursor = hydrateNode(wiring, enter)(
        parent,
        cursor,
        child,
        following?.__tag === "Text" ||
          following?.__tag === "Lazy",
      ).nextSibling;
    });
    while (cursor !== null) {
      const extra = cursor;
      cursor = extra.nextSibling;
      parent.removeChild(extra);
    }
    if (focused?.isConnected && focused.ownerDocument.activeElement !== focused &&
      "focus" in focused && typeof focused.focus === "function") {
      focused.focus({ preventScroll: true });
    }
  };

/** Reconcile native top-layer controls once every node is attached. */
const syncOverlays = (
  root: Element,
  dialogs: Map<HTMLDialogElement, Element | null>,
): void => {
  for (const [dialog, opener] of dialogs) {
    if (root.contains(dialog) && dialog.getAttribute("data-plgg-dialog") === "open") continue;
    dialogs.delete(dialog);
    if (dialog.open) dialog.close();
    if (opener?.isConnected && "focus" in opener && typeof opener.focus === "function") {
      opener.focus({ preventScroll: true });
    }
  }
  for (const dialog of Array.from(root.querySelectorAll<HTMLDialogElement>("dialog[data-plgg-dialog]"))) {
    if (dialog.getAttribute("data-plgg-dialog") !== "open") {
      if (dialog.open) dialog.close();
      continue;
    }
    if (!dialog.isConnected || typeof dialog.showModal !== "function") continue;
    if (!dialogs.has(dialog)) dialogs.set(dialog, dialog.ownerDocument.activeElement);
    if (!dialog.open) dialog.showModal();
  }
  for (const panel of Array.from(root.querySelectorAll<HTMLElement>("[data-plgg-popover][popover]"))) {
    if (!panel.isConnected || typeof panel.showPopover !== "function") continue;
    const open = panel.getAttribute("data-plgg-popover") === "open";
    if (panel.matches(":popover-open") !== open) {
      if (open) panel.showPopover();
      else panel.hidePopover();
    }
  }
};

export type RendererOptions = Readonly<{
  /** Suppress enter animations on the first commit. Defaults to true. */
  suppressInitialEnter?: boolean;
  /** Adopt matching server-rendered DOM on the first commit. Defaults to false. */
  hydrate?: boolean;
}>;

/**
 * Builds a stateful renderer for `container`: each call diffs the next
 * {@link Html} tree against the previously rendered one and patches the DOM in
 * place (full build only on first paint). Replaces the old replace-everything
 * renderer — re-renders are now O(changes), and a focused input keeps its
 * focus, caret, and IME state across a re-render.
 *
 * The remembered previous tree is the renderer's one mutable seam, mirroring the
 * live model owned by `sandbox`/`application`; the DOM itself is the other.
 */
export type Renderer<Msg> = ((
  next: Html<Msg>,
) => void) &
  Readonly<{ dispose: () => void }>;
export const makeRenderer = <Msg>(
  container: Element,
  dispatch: (msg: Msg) => void,
  playOrOptions:
    | Play
    | RendererOptions = waapiPlay,
  options: RendererOptions = {},
): Renderer<Msg> => {
  const play =
    typeof playOrOptions === "function"
      ? playOrOptions
      : waapiPlay;
  const settings =
    typeof playOrOptions === "function"
      ? options
      : playOrOptions;
  // DOM commit seam: mount/update/cleanup may dispatch, but never reenter
  // an unfinished reconciliation or observe a half-mounted host instance.
  let committing = false;
  let disposed = false;
  let disposePending = false;
  const queued: Msg[] = [];
  const wiring: Wiring<Msg> = {
    dispatch: (msg) => {
      if (disposed) return;
      if (committing) queued.push(msg);
      else dispatch(msg);
    },
    hosts: new WeakMap(),
    pendingHosts: new Map(),
    registry: new WeakMap(),
    play,
    keyed: new WeakMap(),
    exiting: new WeakSet(),
    lazyResolved: new WeakMap(),
  };
  // mutable seam: the last tree rendered into `container` (none until first paint)
  let previous: Option<Html<Msg>> = none();
  const dialogs = new Map<HTMLDialogElement, Element | null>();
  const teardown = (): void => {
    disposePending = false;
    queued.length = 0;
    Array.from(container.childNodes).forEach(
      (node) => disposeTree(wiring, node),
    );
    container.replaceChildren();
    syncOverlays(container, dialogs);
    previous = none();
  };
  const render = (next: Html<Msg>): void => {
    if (disposed) return;
    committing = true;
    try {
      pipe(
        previous,
        matchOption(
          () => {
            const enter =
              settings.suppressInitialEnter ===
              false;
            if (settings.hydrate)
              hydrateChildren(wiring, enter)(
                container,
                [next],
              );
            else
              container.replaceChildren(
                createNode(wiring, enter)(
                  next,
                  container,
                ),
              );
          },
          (old: Html<Msg>) =>
            pipe(
              fromNullable(container.firstChild),
              matchOption(
                () => {
                  container.replaceChildren(
                    createNode(wiring)(
                      next,
                      container,
                    ),
                  );
                },
                (domNode: ChildNode) => {
                  reconcile(wiring)(
                    container,
                    domNode,
                    old,
                    next,
                  );
                },
              ),
            ),
        ),
      );
      previous = some(next);
      syncOverlays(container, dialogs);
      flushHosts(wiring);
    } finally {
      committing = false;
      if (disposePending) teardown();
      if (!disposed)
        queued.splice(0).forEach(wiring.dispatch);
    }
  };
  return Object.assign(render, {
    dispose: () => {
      if (disposed) return;
      disposed = true;
      if (committing) {
        disposePending = true;
        return;
      }
      teardown();
    },
  });
};
