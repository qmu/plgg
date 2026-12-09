// @plgg-test-environment dom
import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import {
  fadeIn,
  key,
  onClick,
} from "plgg-view/Html/model/Attribute";
import {
  button,
  div,
  el,
  lazy,
  managedHost,
  text,
} from "plgg-view/Html/model/element";
import {
  makeRenderer,
  type Play,
} from "plgg-view/Program/usecase/render";

test("hydration adopts matching slots and wires keyed, lazy and managed nodes", () => {
  const root = document.createElement("div");
  const section =
    document.createElement("section");
  const action = document.createElement("button");
  const oldText =
    document.createTextNode("before");
  const mismatch = document.createElement("b");
  const host = document.createElement("div");
  action.appendChild(oldText);
  section.appendChild(action);
  const list = document.createElement("div");
  list.appendChild(mismatch);
  list.appendChild(host);
  section.appendChild(list);
  section.appendChild(
    document.createElement("hr"),
  );
  root.appendChild(section);
  const messages: string[] = [];
  const activity: string[] = [];
  const render = makeRenderer(
    root,
    (msg: string) => {
      messages.push(msg);
    },
    { hydrate: true },
  );
  const draw = (msg: string) => {
    activity.push("lazy:" + msg);
    return button([onClick(msg)], [text(msg)]);
  };
  const life = {
    mount: (node: Element) => {
      activity.push(
        node === host ? "mount" : "wrong host",
      );
      return () => {
        activity.push("cleanup");
      };
    },
    update: () => {
      activity.push("update");
    },
  };
  const row = el<string>(
    "span",
    [key("row")],
    [text("row")],
  );
  const island = managedHost<string>(
    "editor",
    [],
    life,
  );
  render(
    el<string>(
      "section",
      [],
      [
        lazy(draw, "first"),
        el("div", [], [row, island]),
      ],
    ),
  );
  const adopted = check(
    root.firstChild,
    toBe(section),
  );
  const adoptedText = check(
    action.firstChild,
    toBe(oldText),
  );
  const updatedText = check(
    oldText.data,
    toBe("first"),
  );
  const replaced = list.children.item(0);
  const replacedTag = check(
    replaced?.localName,
    toBe("span"),
  );
  const trimmed = check(
    section.children.length,
    toBe(2),
  );
  action.dispatchEvent(new Event("click"));
  render(
    el<string>(
      "section",
      [],
      [
        lazy(draw, "first"),
        el("div", [], [island, row]),
      ],
    ),
  );
  const moved = check(
    list.children.item(1) === replaced,
    toBe(true),
  );
  render(
    el<string>(
      "section",
      [],
      [
        lazy(draw, "second"),
        el("div", [], [island, row]),
      ],
    ),
  );
  action.dispatchEvent(new Event("click"));
  render.dispose();

  return all([
    adopted,
    adoptedText,
    updatedText,
    replacedTag,
    trimmed,
    moved,
    check(messages, toEqual(["first", "second"])),
    check(
      activity,
      toEqual([
        "lazy:first",
        "mount",
        "update",
        "lazy:second",
        "update",
        "cleanup",
      ]),
    ),
  ]);
});

test("replace remains the default and enter starts on subsequent inserts", () => {
  const root = document.createElement("div");
  const server = document.createElement("div");
  root.appendChild(server);
  const played: Element[] = [];
  const play: Play = (node) => {
    played.push(node);
    return Promise.resolve();
  };
  const render = makeRenderer(
    root,
    () => {},
    play,
  );
  render(
    div(
      [fadeIn(100)],
      [button([fadeIn(100)], [])],
    ),
  );
  const replaced = check(
    root.firstChild === server,
    toBe(false),
  );
  const initial = check(played.length, toBe(0));
  render(
    div(
      [],
      [
        button([fadeIn(100)], []),
        button([fadeIn(100)], []),
      ],
    ),
  );
  return all([
    replaced,
    initial,
    check(played.length, toBe(1)),
    check(
      played[0],
      toBe(
        root.firstElementChild?.children.item(1),
      ),
    ),
  ]);
});

test("hydration matches keyed server siblings before consuming positional slots", () => {
  const root = document.createElement("div");
  const list = document.createElement("ul");
  const first = document.createElement("li");
  first.setAttribute("data-plgg-key", "first");
  const last = document.createElement("li");
  last.setAttribute("data-plgg-key", "last");
  const unkeyed = document.createElement("li");
  list.appendChild(first);
  list.appendChild(unkeyed);
  list.appendChild(last);
  root.appendChild(list);

  const render = makeRenderer(root, () => undefined, { hydrate: true });
  render(el("ul", [], [
    el("li", [key("last")], [text("last")]),
    el("li", [], [text("unkeyed")]),
    el("li", [key("fresh")], [text("fresh")]),
    el("li", [key("first")], [text("first")]),
  ]));
  return all([
    check(list.children.item(0), toBe(last)),
    check(list.children.item(1), toBe(unkeyed)),
    check(list.children.item(2)?.textContent, toBe("fresh")),
    check(list.children.item(3), toBe(first)),
    check(first.hasAttribute("data-plgg-key"), toBe(false)),
  ]);
});
