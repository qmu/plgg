# URL から一覧画面の状態を復元する

一覧を「未処理」に絞り込んで同僚に URL を送ったのに、相手には「すべて」が表示されると、どの項目を見てほしかったのか伝わりません。一方、まだ入力中の下書きまで共有する必要はありません。画面で使う値のうち、どれを URL に残すか決めておきます。リンクを初めて開いたときも、ブラウザーの「戻る」で同じ URL に戻ったときも、同じ関数で URL を読み取れば絞り込みを復元できます。

## URL からタブを選び、選んだタブを URL に書く

一覧には「すべて」と「未処理」の二つのタブがあります。「未処理」を選んだときの URL には `?tab=open` を付け、「すべて」を選んだときはクエリを省きます。URL に知らない値が指定されていた場合も「すべて」を表示します。次の `tabs.ts` では、URL のクエリを扱うのに `plgg-router` を使い、選んだタブと画面の表示を対応させるのに `plgg-view` を使います。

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

ボタンを押すと、どのタブを選んだかがメッセージとして `update` に渡り、画面のモデルが更新されます。`view` は新しいモデルから見出しを決め、plgg-view は `toUrl` で組み立てた URL をアドレスバーに表示します。ブラウザーで前のページに戻ったときは、`onUrlChange` が移動先の URL を読み取り、表示するタブをメッセージで伝えます。ボタンを作るコードに、DOM やアドレスバーを書き換える処理を書く必要はありません。

`serializeQuery` は値が空の項目を省き、残りのキーを並べ替えてからエンコードします。どのタブから「すべて」に戻っても URL が同じになるのはこのためです。読む側の `parseQuery` は同じキーが二回あれば後ろの値を使います。空文字と未指定を区別したい画面では、URL の書き方も分けてください。両方とも空の値として `serializeQuery` に渡すと、どちらも URL から消えて、あとで区別できません。

## 直リンクと「戻る」で同じタブが開くかを確かめる

次の `tabs.spec.ts` を `tabs.ts` と同じディレクトリに保存し、`npx plgg-test .` を実行してください。最初のテストでは `/?tab=open` を直接開き、見出しが「未処理」（`Open`）になることを確かめます。そこから「すべて」のボタンを押すとクエリが消えます。元の URL に書き戻してブラウザーの履歴移動を知らせる `popstate` イベントを送ると、見出しは「未処理」に戻ります。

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

二つ目のテストでは `?tab=archived` という未知の値で画面を開きます。初期表示は「すべて」（`All`）ですが、アドレスバーには元のクエリが残ります。plgg-view が URL を書き直すのは、メッセージを処理したあとだからです。

次に、履歴で `?tab=all&tab=open` に戻った場合を試します。`tab` が二つあるので後ろの `open` が採用され、画面には「未処理」と表示されます。このとき `fromUrl` は `replace` を指定するので、現在の履歴の URL だけが `?tab=open` に書き換わります。「戻る」の途中で新しい履歴が増えることはありません。

ボタンで別のタブを選んだときは `push` で履歴を一件追加するので、利用者は一度「戻る」を押せば前の表示に戻れます。検索語を一文字打つたびに履歴を追加すると、元の画面に戻るまでに何度も「戻る」を押すことになります。リポジトリの To-Do アプリでは、絞り込みを切り替えたときには `push`、検索語を書き換えたときには `replace` を使います。モデルでも、入力中の下書きと URL に載せる検索語は別々に保持しています。[To-Do アプリが履歴を更新する箇所](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/example/src/app.ts)

plggmatic のアプリで一覧の隣に詳細を次々と開く場合は、どの詳細画面をどの順番で開いたかも URL から復元する必要があります。列ごとに履歴を持つと、一つの URL を開いても画面全体を再現できません。そこで、各列を表示する部品の一つ上で、画面全体の履歴をまとめて管理します。plggmatic-example では、宣言を基に一覧と詳細を組み立て、開いた順に列を並べる画面を試せます。[一覧と詳細を複数の列に表示する例](https://plggmatic.qmu.co.jp/tpl-workspace/)
