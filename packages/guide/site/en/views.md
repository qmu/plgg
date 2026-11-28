# Restoring a view from its URL

Share a link to a filtered list and the recipient should see the same list. An unfinished draft may belong only to the current session. Decide which part of the screen model travels in the URL. Use the same decoding rule when the user first opens a link and when Back takes them to that address again.

## Round-trip between the model and the URL

This list has two tabs. Open items use `?tab=open` and the full list has no query. In this application an unrecognized value also opens the full list. The program uses `plgg-router` and `plgg-view`.

### `tabs.ts`

```ts
import {
  parseQuery,
  serializeQuery,
} from "plgg-router";
import { el, onClick, text } from "plgg-view";
import {
  cmdNone,
  makeUrl,
  type Application,
  type Url,
} from "plgg-view/client";

type Tab = "all" | "open";
const fromUrl = (url: Url): Tab =>
  parseQuery(url.search)["tab"] === "open"
    ? "open"
    : "all";

export const tabs: Application<Tab, Tab> = {
  init: (url) => [fromUrl(url), cmdNone()],
  update: (tab) => [tab, cmdNone()],
  onUrlChange: fromUrl,
  toUrl: (tab) =>
    makeUrl(
      "/",
      serializeQuery({
        tab: tab === "all" ? "" : tab,
      }),
    ),
  historyMode: () => "push",
  view: (tab) =>
    el(
      "section",
      [],
      [
        el(
          "h1",
          [],
          [text(tab === "open" ? "Open" : "All")],
        ),
        el(
          "button",
          [onClick("all")],
          [text("All items")],
        ),
        el(
          "button",
          [onClick("open")],
          [text("Open items")],
        ),
      ],
    ),
};
```

Clicking a button sends the selected tab as a message to `update`. The new model determines the heading, and the runtime reflects `toUrl` in the address bar. In the opposite direction, a history event passes the current URL to `onUrlChange`, which produces the message to dispatch. The tab code needs neither a DOM mutation nor a direct history write.

`serializeQuery` omits empty values, sorts keys and encodes them. Returning to the full list therefore produces a stable URL. When a key appears twice, `parseQuery` takes the last value. If your screen distinguishes an explicit empty string from an absent field, they need distinct wire representations to survive a round trip.

## Exercise a deep link and a history change

Save this as `tabs.spec.ts` beside `tabs.ts` and run `npx plgg-test .`. Start on the deep link for open items and click All. The query should disappear. Then simulate a history event at the previous URL and read the heading again.

```ts
// @plgg-test-environment dom
import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import { application } from "plgg-view/client";
import { tabs } from "./tabs.ts";

test("restores the selected tab from history", () => {
  const root = document.createElement("div");
  const history = window.history;
  history.replaceState({}, "", "/?tab=open");
  const stop = application({
    ...tabs,
    render: "sync",
  })(root);
  const heading = () =>
    root.querySelector("h1")?.textContent;
  try {
    const first = heading();
    root
      .querySelector("button")
      ?.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
        }),
      );
    const selected = heading();
    const search = window.location.search;
    history.replaceState({}, "", "/?tab=open");
    window.dispatchEvent(new Event("popstate"));
    return all([
      check(first, toBe("Open")),
      check(selected, toBe("All")),
      check(search, toBe("")),
      check(heading(), toBe("Open")),
    ]);
  } finally {
    stop();
  }
});
```

This example pushes a tab change onto history so Back can return to the previous selection. Pushing every keystroke in a search field would make users retrace the word one character at a time. The repository's To-Do app uses `push` for a filter change and `replace` for edits to the search term. Its model keeps the draft separate from the search term reflected in the URL. [View and history in the To-Do application](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/example/src/app.ts)

In a multi-column plggmatic application, restoring a view also means restoring which details were opened and in what order. Separate histories in individual column components cannot reconstruct the whole workspace from one URL. The shared shell handles navigation. The plggmatic-example workspace demonstrates list and detail views built from a declaration. [Workspace and navigation examples](https://plggmatic.qmu.co.jp/en/)
