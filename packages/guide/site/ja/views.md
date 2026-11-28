# URL から画面の状態を復元する

絞り込みを切り替えた一覧の URL を同僚に送ったら、同じ一覧を開いてほしいものです。一方、入力中の下書きまでリンクに含めたいとは限りません。まず、画面のモデルのうち URL に残す値を決めます。次に、最初にリンクを開いたときと、ブラウザーの「戻る」でその URL に戻ったときに同じ変換を使います。

## URL からタブを選び、選んだタブを URL に書く

この一覧には「すべて」と「未処理」の表示があります。未処理を選ぶと `?tab=open`、すべてならクエリなしと決めます。未知の値を受け取った場合も、ここではすべてを表示します。次のファイルには `plgg-router` と `plgg-view` を使います。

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
type Selection = { tab: Tab; history: "push" | "replace" };
const fromUrl = (url: Url): Selection => ({
  tab: parseQuery(url.search)["tab"] === "open" ? "open" : "all",
  history: "replace",
});
const selectTab = (tab: Tab): Selection => ({ tab, history: "push" });

export const tabs: Application<Selection, Selection> = {
  init: (url) => [fromUrl(url), cmdNone()],
  update: (selection) => [selection, cmdNone()],
  onUrlChange: fromUrl,
  toUrl: ({ tab }) =>
    makeUrl(
      "/",
      serializeQuery({
        tab: tab === "all" ? "" : tab,
      }),
    ),
  historyMode: (_previous, next) => next.history,
  view: ({ tab }) =>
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
          [onClick(selectTab("all"))],
          [text("All items")],
        ),
        el(
          "button",
          [onClick(selectTab("open"))],
          [text("Open items")],
        ),
      ],
    ),
};
```

ボタンを押すと、選んだタブがメッセージとして `update` に届きます。モデルが変われば `view` が見出しを選び直し、ランタイムが `toUrl` の結果をアドレスバーに反映します。反対に履歴を移動すると、現在の URL を `onUrlChange` がメッセージに戻します。タブ自身が DOM やアドレスバーを書き換える必要はありません。

`serializeQuery` は値が空の項目を省き、キーを並べ替えてエンコードします。そのため「すべて」に戻ったときの URL は常に同じです。`parseQuery` は同じキーが二度あると後の値を採用します。空文字と未指定を区別したい画面なら、両方を空の項目として書き出すと復元できません。

## 直リンクと履歴移動を別々に試す

`tabs.ts` の隣に次のコードを `tabs.spec.ts` として置き、`npx plgg-test .` で実行します。未処理への直リンクから「すべて」を押すとクエリが消えます。元の URL を設定して `popstate` を送ると、見出しは再び「未処理」になります。

### `tabs.spec.ts`

```ts
// @plgg-test-environment dom
import {
  all,
  check,
  test,
  toBe,
  vi,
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
  const pushed = vi.spyOn(history, "pushState");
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
      check(pushed.mock.calls.length, toBe(1)),
      check(heading(), toBe("Open")),
    ]);
  } finally {
    pushed.mockRestore();
    stop();
  }
});

test("opens an unknown tab and reads repeated keys", () => {
  window.history.replaceState({}, "", "/?tab=archived");
  const root = document.createElement("div");
  const stop = application({ ...tabs, render: "sync" })(root);
  const heading = () => root.querySelector("h1")?.textContent;
  const initial = heading();
  const original = window.location.search;
  window.history.replaceState({}, "", "/?tab=all&tab=open");
  const replaced = vi.spyOn(window.history, "replaceState");
  try {
    window.dispatchEvent(new Event("popstate"));
    return all([
      check(replaced.mock.calls.length, toBe(1)),
      check(initial, toBe("All")),
      check(original, toBe("?tab=archived")),
      check(heading(), toBe("Open")),
      check(window.location.search, toBe("?tab=open")),
    ]);
  } finally {
    replaced.mockRestore();
    stop();
  }
});
```

最初に未知のタブを指定すると、初期表示は「すべて」になります。この時点ではアドレスバーに元のクエリが残ります。URL を書き直すのはメッセージを処理した後です。同じキーを二つ指定した場合は後ろの値でタブが決まります。履歴移動で `?tab=all&tab=open` に戻ると、表示は「未処理」になります。`fromUrl` が選んだ `replace` で現在の履歴だけを `?tab=open` に書き直すので、戻る途中に新しい履歴が増えるのを防げます。

この例ではタブの変更を履歴に積むので、一つ前の表示に戻れます。検索語を一文字入力するごとに同じことをすると、「戻る」を何度も押すことになります。リポジトリの To-Do アプリは、フィルターを変えたときは `push`、検索語の編集では `replace` を選びます。下書きと URL に反映する検索語もモデル上で分けています。[To-Do アプリの画面と履歴](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/example/src/app.ts)

複数の列を持つ plggmatic のアプリでは、どの詳細画面をどの順で開いたかも復元の対象です。列を表示する部品に個別の履歴を持たせると、一つの URL から全体を復元できません。共通の画面枠がナビゲーションを受け持ちます。宣言から一覧・詳細を組み立てる実例は plggmatic-example にあります。[複数列の画面で道筋を復元する作例](https://plggmatic.qmu.co.jp/tpl-workspace/)
