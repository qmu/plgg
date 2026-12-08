# パーツを登録する

パーツ（`Part`）を登録すると、特定の名前のコードブロックを独自の HTML として描画できます。描画された要素のうち、ブラウザー上のスクリプトで対話的な操作を加える領域をアイランド（island）と呼びます。ここでは、コードブロックの文字列をそのまま表示し、JavaScript が有効なときだけ文字数を末尾に添える `word-note` パーツを作ります。

## 静的 HTML の描画を登録する

`site.config.ts` と同じディレクトリに `site.parts.ts` を作成します。`plgg-view` の `text` ヘルパーを使うと、入力に `<` や `>` が含まれていてもエスケープしてテキストとして安全に表示できます。

```ts
import type { Part } from "plggpress";
import { el, text } from "plgg-view";

export default {
  parts: [{
    name: "word-note",
    render: (code) => el("pre", [], [text(code)]),
    css: '[data-island="word-note"] small { display: block }',
    runtime: "./word-note.js",
  }] satisfies readonly Part[],
};
```

## ブラウザー側のスクリプトを書く

`site.config.ts` と同じディレクトリに、ブラウザーが直接読み込める ES モジュールとして `word-note.js` を作成します。デフォルトエクスポートの `mount` 関数には、アイランド要素と `{ code, info }` が渡されます。`info` はコードブロック開始行の文字列（パーツ名とオプション）です。クリーンアップ関数を返しておくと、列が閉じられたときに呼び出されます。

```js
export default function mount(root, { code }) {
  const count = document.createElement("small");
  count.textContent = String(Array.from(code.trimEnd()).length);
  root.append(count);
  return () => count.remove();
}
```

Markdown ページに次のコードブロックを書いてビルドします。`runtime` には `site.config.ts` からの相対パス、またはパッケージ名を指定できます。外部モジュールに依存する場合は、サイトをビルドする前に 1 つのブラウザー用ファイルにバンドルしておきます。

~~~~markdown
```word-note
Field notebook
```
~~~~

`name` には英数字・`_`・`-` が使えます。登録済みの名前を指定すると、組み込みパーツを含め既存のパーツを置き換えられます。`lazy: true` を指定すると、オプションなしのコードブロックではポインター操作・タッチ・フォーカスが発生するまでモジュールの読み込みを遅延します。シートレイアウト用の操作ボタンを定義する場合は `tools` マップを渡せます。図のパーツのほか、[plggmatic のカタログ](https://plggmatic.qmu.co.jp/)でもこの仕組みを使って UI コンポーネントの実例を描画しています。
