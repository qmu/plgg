// @plgg-test-environment dom
import { setImmediate } from "node:timers/promises";
import { runInNewContext } from "node:vm";
import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import {
  leavingAttr,
  shellClass,
} from "plggstrap/Meta/model/classHooks";
import {
  columnAttr,
  navHookName,
} from "plggstrap/Navigate/model/marker";
import { navigationInitScript } from "plggstrap/Navigate/usecase/navigationScript";
import { nativeNavigationScript } from "plggstrap/Navigate/usecase/nativeNavigationScript";

// Exercise the published hook with plgg-test's DOM.
// Supply the layout and animation clock a DOM without
// a rendering engine cannot provide.
const reader = (
  finished: Promise<void>,
  mode:
    | "normal"
    | "reduced"
    | "legacy"
    | "unstyled" = "normal",
) => {
  const strip = document.createElement("div");
  const host = { querySelector: () => strip };
  Object.assign(strip, {
    querySelectorAll: () => strip.children,
  });
  const column = (path: string) => {
    const node =
      document.createElement("section");
    node.setAttribute(columnAttr, path);
    strip.appendChild(node);
    return Object.defineProperties(node, {
      nextElementSibling: {
        get: () => node.nextSibling,
      },
      closest: { value: () => null },
      getBoundingClientRect: {
        value: () => ({ width: 480 }),
      },
      getAnimations: {
        value: () =>
          mode !== "unstyled" &&
          node.hasAttribute(leavingAttr)
            ? [
                {
                  animationName: "pm-page-out",
                  finished,
                },
              ]
            : [],
      },
    });
  };
  const first = column("/a/");
  const middle = column("/b/");
  const last = column("/c/");
  const urls: string[] = [];
  const record = (url: string) => urls.push(url);
  const location = new URL(
    "https://example.test/a/?c=/b/,/c/",
  );
  const context = {
    document: {
      createElement: document.createElement,
      body: document.body,
      documentElement:
        document.createElement("html"),
      querySelector: (selector: string) =>
        selector === "." + shellClass
          ? host
          : null,
      querySelectorAll: () =>
        [first, middle, last].filter(
          (node) =>
            node.parentNode &&
            !node.hasAttribute(leavingAttr),
        ),
      addEventListener: () => undefined,
      dispatchEvent: () => true,
    },
    window: {
      location,
      addEventListener: () => undefined,
      matchMedia: () => ({
        matches: mode === "reduced",
      }),
    },
    location: Object.assign(location, {
      assign: record,
    }),
    history: {
      pushState: (
        _data: unknown,
        _title: string,
        url: string,
      ) => record(url),
    },
    MutationObserver: function () {
      return { observe: () => undefined };
    },
    AbortController,
    Event,
    fetch,
    URL,
  };
  runInNewContext(
    mode === "legacy"
      ? navigationInitScript
      : nativeNavigationScript("/"),
    context,
  );
  const fold = (index: number): void => {
    runInNewContext(
      `window.${navHookName}.fold(${index})`,
      context,
    );
  };
  const reconcile = (): void => {
    location.search = "?c=/c/";
    runInNewContext(
      `window.${navHookName}.reconcile()`,
      context,
    );
  };
  return {
    first,
    middle,
    last,
    urls,
    fold,
    reconcile,
  };
};

test("closing the middle column updates history and focus but keeps its space until the exit finishes", async () => {
  const { first, middle, last, urls, fold } =
    reader(Promise.resolve());
  fold(1);
  const during = all([
    check(
      first.nextSibling === middle,
      toBe(true),
    ),
    check(
      middle.nextSibling === last,
      toBe(true),
    ),
    check(
      middle.hasAttribute(leavingAttr),
      toBe(true),
    ),
    check(middle.inert, toBe(true)),
    check(middle.style.flex, toBe("0 0 480px")),
    check(
      document.activeElement === last,
      toBe(true),
    ),
    check(
      urls.join(),
      toBe("https://example.test/a/?c=/c/"),
    ),
  ]);
  await setImmediate();
  return all([
    during,
    check(first.nextSibling === last, toBe(true)),
  ]);
});

const closesImmediately = (
  mode: "reduced" | "unstyled",
) => {
  const { first, last, fold } = reader(
    Promise.resolve(),
    mode,
  );
  fold(1);
  return check(
    first.nextSibling === last,
    toBe(true),
  );
};

test("reduced motion removes the column synchronously", () =>
  closesImmediately("reduced"));

test("an unstyled strip removes the column synchronously", () =>
  closesImmediately("unstyled"));

test("the legacy reader keeps the right neighbour when the URL closes a middle column", async () => {
  const { first, middle, last, reconcile } =
    reader(Promise.resolve(), "legacy");
  reconcile();
  const during = all([
    check(
      middle.hasAttribute(leavingAttr),
      toBe(true),
    ),
    check(
      last.hasAttribute(leavingAttr),
      toBe(false),
    ),
  ]);
  await setImmediate();
  return all([
    during,
    check(first.nextSibling === last, toBe(true)),
  ]);
});

test("a cancelled exit cleans up even after a second close", async () => {
  const { first, urls, fold } = reader(
    Promise.reject(new Error("cancelled")),
  );
  fold(1);
  fold(1);
  await setImmediate();
  return all([
    check(first.nextSibling, toBe(null)),
    check(
      urls[1],
      toBe("https://example.test/a/"),
    ),
  ]);
});

test("closing the head hands off only after its exit", async () => {
  const { urls, fold } = reader(
    Promise.resolve(),
  );
  fold(0);
  const during = check(urls.length, toBe(0));
  await setImmediate();
  return all([
    during,
    check(
      urls.join(),
      toBe("https://example.test/b/?c=/c/"),
    ),
  ]);
});

test("a new close supersedes a pending head handoff", async () => {
  const { first, urls, fold } = reader(
    Promise.resolve(),
  );
  fold(0);
  fold(2);
  await setImmediate();
  return all([
    check(first.inert, toBe(false)),
    check(
      first.hasAttribute(leavingAttr),
      toBe(false),
    ),
    check(
      urls.join(),
      toBe("https://example.test/a/?c=/b/"),
    ),
  ]);
});
