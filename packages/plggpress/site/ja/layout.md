# 目次と外観を整える

サイドバーは `sidebar` に書いた順に表示されます。最上位は章、その下の `items` はページや小見出しです。リンクを持たない項目は見出しとして使えます。末端にも `items: []` を書きます。

たとえば[最初のサイト](/start/)の目次に持ち物のページを加えてみましょう。`site.config.ts` のデフォルトエクスポートより前に次の定義を置き、設定の `sidebar` を `...navigation` に置き換えます。

```ts
const navigation = {
  sidebarStyle: "tree",
  sidebarGroups: "toggle",
  controls: "sidebar",
  sidebar: [
    {
      text: "Handbook",
      items: [
        { text: "Home", link: "/", items: [] },
        {
          text: "Supplies",
          link: "/supplies/",
          items: [],
        },
      ],
    },
  ],
};
```

`tree` は一列にツリーを表示し、`toggle` は章を開閉できるようにします。`numbered` はツリーの項目に番号を振り、`plain` は選んだ章を隣の列に展開します。`controls: "sidebar"` で明暗の切り替えとソーシャルリンクを目次の下にまとめられます。

## サイト独自のページへのリンク

サイドバーの `link` は、Markdown のないルートにも向けられます。サイト独自の worker やサーバーが返すページには `kind: "link"` を付けます。

```ts
const company = {
  text: "会社情報",
  items: [
    {
      text: "会社概要",
      link: "/about",
      kind: "link",
      items: [],
    },
    {
      text: "お問い合わせ",
      link: "/contact",
      kind: "link",
      items: [],
    },
  ],
} satisfies SidebarGroupInput;
```

`plggpress` から `SidebarGroupInput` 型をインポートし、`company` を `sidebar` に追加します。標準の plggmatic の行で表示され、描画時の現在のルートと一致すると `aria-current="page"` が付きます。末尾のスラッシュの有無は問いません。言語別の設定では `text` を翻訳し、リンクは `base` を含めずに書きます。`base: "/en/"` なら `/about` は `/en/about` になります。

この宣言があるルートへのリンクは、クエリーやアンカーを含んでいても、生成する文書がなくてもビルドのリンク検証を通ります。子項目にはそれぞれ宣言が必要です。`kind` を省略するか `kind: "doc"` とすると通常の文書検証を維持します。生成する文書がある場合は、リンクとして宣言していてもアンカーを検証します。外部 URL へのリンクにはこの宣言は不要です。

この設定はナビゲーションとリンク検証のためのもので、ページ、ルートハンドラー、列タイトルは生成しません。plggpress が描画するのは検出した Markdown ページと標準の 404 ページです。独自ページの本文、タイトル、現在のルートと列の印は、そのページを返すサーバーで指定します。別のページの HTML をコピーしただけでは、それらの値は切り替わりません。

## 幅とスキン

本文中心なら既定の `contentWidth: "measure"` を使います。図やカタログなら `"fill"` にすると、開いているページが残りの幅を分け合います。配色を指定する `theme` は `light` と `dark` のパレットを受け取ります。`appearance` には書体、角の丸み、余白、動きなどをまとめたスキンを渡します。たとえば `import { soft } from "plggmatic";` を設定ファイルに加え、`appearance: soft` を指定します。[plggmatic のカタログ](https://plggmatic.qmu.co.jp/)で部品やレイアウトを確認できます。

## 言語ごとの公開先

このガイドでは、日本語と英語で同じ名前の原稿を別のフォルダーに置きます。ビルド時に `SITE_LOCALE` を設定ファイルで読み、タイトル、説明、目次、`base` を選びます。日本語の `base` は `/`、英語は `/en/` です。本文では同じ内部パスを使い、目次の末尾からもう一方の言語に移れます。[公開の手順](/operations/)も参照してください。
