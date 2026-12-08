# サイドバーと外観

サイドバーは `site.config.ts` の `sidebar` に記述した順序で表示されます。最上位のグループがセクションになり、その下の `items` にはページやネストしたグループを並べます。`link` を省略した項目はグループ見出しとして使え、末端の項目にも `items: []` を指定します。

たとえば、[最初のサイトを作る](/start/)で作った **Supplies** ページをサイドバーに追加してみましょう。`site.config.ts` のデフォルトエクスポートより前に次の定義を置き、元の `sidebar` プロパティを `...navigation` に置き換えます。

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

`sidebarStyle` を `"tree"` にすると 1 列のツリー表示になり、`sidebarGroups: "toggle"` で各セクションを開閉できるようになります。`"numbered"` はツリー項目に番号を振り、既定の `"plain"` は選んだセクションを隣の列に展開します。`controls: "sidebar"` を指定すると、テーマ切り替えボタンとソーシャルリンクをサイドバーの下部にまとめられます。

## サイト独自のページへのリンク

サイドバーの `link` は、対応する Markdown 原稿がないルートにも向けられます。独自の Worker やサーバーが応答を返すルートには `kind: "link"` を指定します。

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

`plggpress` から `SidebarGroupInput` 型をインポートし、`company` を `sidebar` に追加します。これらの項目も通常のサイドバー項目と同じ plggmatic のスタイルで表示され、描画中のルートと一致するときは（末尾スラッシュの有無にかかわらず）`aria-current="page"` が付与されます。多言語サイトの設定では `text` を言語ごとに翻訳し、`link` は `base` を除いたパスで記述します（`base: "/en/"` なら `/about` は `/en/about` に解決されます）。

`kind: "link"` を宣言したルートへのリンクは、対応する Markdown ページが生成されなくても（クエリ文字列や `#` アンカー付きを含め）ビルド時のリンク検証を通過します。子項目がある場合は項目ごとに宣言が必要です。`kind` を省略するか `kind: "doc"` を指定すると、通常どおり Markdown ページの存在を検証します。なお、`kind: "link"` を指定していても同名の Markdown ページが生成される場合は、見出しアンカーの検証が行われます。外部 URL へのリンクにはこの宣言は不要です。

この宣言はサイドバー表示とリンク検証のための設定であり、ページ本体・ルートハンドラー・列タイトルを生成するものではありません。plggpress が生成するのは、検出した Markdown ページと標準の 404 ページのみです。独自ページの本文やタイトル、現在開いているルート・列を示す属性は、そのルートを配信するサーバー側で出力してください。他ページの HTML をそのまま流用しただけでは、これらの値は切り替わりません。

## 列幅とスキン

文章中心のサイトでは既定の `contentWidth: "measure"` が適しています。図やカタログのように広い領域を使いたい場合は `"fill"` にすると、開いている列同士で残りの横幅を分け合います。配色を指定する `theme` には `light` と `dark` のカラーパレットを渡します。`appearance` には書体・角丸・余白・アニメーションなどをまとめたスキンを指定します。たとえば設定ファイルに `import { soft } from "plggmatic";` を加え、`appearance: soft` と書きます。利用可能なコンポーネントやレイアウトは [plggmatic のカタログ](https://plggmatic.qmu.co.jp/)で確認できます。

## 言語ごとの公開パス

このサイトでは、日本語と英語で同じファイル名の原稿を別々のディレクトリに置いています。ビルド時に環境変数 `SITE_LOCALE` を `site.config.ts` で読み取り、タイトル・説明文・サイドバー・`base` を切り替えます。日本語の `base` は `/`、英語は `/en/` のため、本文中の内部リンクは両言語で同じパスを使えます。サイドバー下部の切り替えリンクからもう一方の言語へ移動できます。出力ディレクトリの構成は[ビルドと公開](/operations/)を参照してください。
