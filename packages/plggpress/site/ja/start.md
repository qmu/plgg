# 最初のサイトを作る

ここでは Node.js と npm を使い、2 ページのハンドブック（ガイドサイト）を作ります。初めて plgg を使う場合は、次のコマンドでソースを取得し、付属のスクリプトで依存パッケージと CLI をビルドします。

```sh
git clone https://github.com/qmu/plgg.git
cd plgg
sh scripts/build.sh
```

ビルド済みのリポジトリがある場合は、そのルートから始められます。原稿を置くディレクトリを作りましょう。

```sh
mkdir -p handbook/docs
cd handbook
```

`site.config.ts` を作成します。`base` は公開先のパスです。サイドバーにはトップページへのリンクを 1 つ置きます。

```ts
export default {
  title: "Handbook",
  description: "A field guide",
  base: "/",
  nav: [],
  sidebar: [{ text: "Handbook", items: [
    { text: "Home", link: "/", items: [] },
  ] }],
  social: [],
  dev: { allowedHosts: [] },
};
```

`docs/index.md` がトップページになります。もう 1 つ `docs/supplies.md`（持ち物のページ）を同じディレクトリに作成し、トップページからリンクします。

```sh
printf '# Handbook\n\n[Supplies](./supplies.md)\n' > docs/index.md
printf '# Supplies\n\nPack a pencil and a notebook.\n' > docs/supplies.md
npx plggpress dev --contentDir docs
```

ブラウザーで `http://localhost:5173/` を開き、**Supplies** をクリックします。右の列に **Supplies** ページが開いたら、`docs/supplies.md` の本文を書き換えて保存してください。ブラウザーの表示が自動で更新されます。

Ctrl+C で開発サーバーを止め、次のコマンドを実行します。`dist/index.html` と `dist/supplies/index.html` が生成されれば完成です。ページを増やすときのリンクの書き方は、[Markdown とリンク](/markdown/)を参照してください。

```sh
npx plggpress build --contentDir docs --outDir dist
```

## トップページを製品ページにする

トップページ（`docs/index.md`）のフロントマター（先頭の YAML）に `layout: home` を指定すると、ページ上部に大きなサイト名、1 行のキャッチコピー、アクションボタン、インストールコマンドを並べたヒーローセクションが表示されます。`text`・`install`・`primary`・`secondary` は省略できます。トップページは左上のサイト名からいつでも開けるため、`layout: home` を使う場合は上の例で `sidebar` に入れた `Home` リンクを外して構いません。

```yaml
---
layout: home
hero:
  name: Handbook
  tagline: 現場で使う手順を一か所に。
  text: 道具の扱い方と点検の手順をまとめています。
  install: npm install handbook
primary: {label: はじめる, link: /supplies/}
secondary: {label: GitHub, link: "https://github.com/example/handbook"}
---
```
