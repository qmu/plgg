# URL から画面の状態を復元する

絞り込みを切り替えた一覧の URL を同僚に送ったら、同じ一覧を開いてほしいものです。一方、入力中の下書きまでリンクに含めたいとは限りません。まず、画面のモデルのうち URL に残す値を決めます。次に、最初にリンクを開いたときと、ブラウザーの「戻る」でその URL に戻ったときに同じ変換を使います。

## URL とモデルを往復する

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

ボタンを押すと、選んだタブがメッセージとして `update` に届きます。モデルが変われば `view` が見出しを選び直し、ランタイムが `toUrl` の結果をアドレスバーに反映します。反対に履歴を移動すると、現在の URL を `onUrlChange` がメッセージに戻します。タブ自身が DOM やアドレスバーを書き換える必要はありません。

`serializeQuery` は値が空の項目を省き、キーを並べ替えてエンコードします。そのため「すべて」に戻ったときの URL は常に同じです。`parseQuery` は同じキーが二度あると後の値を採用します。空文字と未指定を区別したい画面なら、両方を空の項目として書き出すと復元できません。

## 直リンクと履歴移動を別々に試す

`tabs.ts` の隣に次のコードを `tabs.spec.ts` として置き、`npx plgg-test .` で実行します。未処理への直リンクから「すべて」を押すとクエリが消えます。元の URL に移った履歴イベントを起こすと、見出しが「未処理」に戻ります。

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

この例ではタブの変更を履歴に積むので、一つ前の表示に戻れます。検索語を一文字入力するごとに同じことをすると、「戻る」を何度も押すことになります。リポジトリの To-Do アプリは、フィルターを変えたときは `push`、検索語の編集では `replace` を選びます。下書きと URL に反映する検索語もモデル上で分けています。[To-Do アプリの画面と履歴](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/example/src/app.ts)

複数の列を持つ plggmatic のアプリでは、どの詳細画面をどの順で開いたかも復元の対象です。列を表示する部品に個別の履歴を持たせると、一つの URL から全体を復元できません。共通の画面枠がナビゲーションを受け持ちます。宣言から一覧・詳細を組み立てる実例は plggmatic-example にあります。[画面構成とナビゲーションの実例](https://plggmatic.qmu.co.jp/)
