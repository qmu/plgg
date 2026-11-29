# 文書とサイト

| パッケージ | 役割 |
| --- | --- |
| `plggpress` | Markdown から静的サイトを作るジェネレーター。型付きのサイト設定、ビルド時のリンク検査、開発サーバー。このサイトも plggpress で作っています。 |
| `plgg-md` | Markdown を型付きのデータ（構文木）に変えるパーサー。失敗は `Result` で返します。 |
| `plgg-highlight` | TypeScript・JavaScript・JSON のコードに色を付けます。依存はありません。 |
| `plgg-cms` | plggpress と組み合わせる、動的なコンテンツ管理。管理画面、配信 API、認証、メディア、MCP のツール。 |

## plggpress

```sh
npm install plggpress
```

サイトの構成を `site.config.ts` に書き、Markdown のファイルを置きます。

```text
site.config.ts
content/
  index.md
  guide/
    setup.md
```

| コマンド | 内容 |
| --- | --- |
| `plggpress dev` | 開発サーバー。ファイルを変えると再読み込みします。 |
| `plggpress build --config site.config.ts --contentDir content --outDir dist` | すべてのページを静的なファイルに出力します。 |

`site.config.ts` は `defineSite` で検証されます。サイト名、説明、サイドバー、言語の切り替えを型の付いたデータとして書き、間違いがあればビルドの前に、どの項目が悪いかを示して止まります。

ビルドでは、サイト内のすべてのリンクと見出しへのリンクを検査します。リンク切れがあればビルドは失敗します。

画面は [plggmatic](/packages/view/#plggmatic) の部品で組み立てるので、サイトごとに CSS を書く必要はありません。

詳しい使い方は [plggpress のドキュメント](https://plggpress.qmu.co.jp/) にあります。

## plgg-md

plggpress が使う Markdown のパーサーです。前付け（frontmatter）、見出し、段落、リスト、表、コードブロック、引用を、`Box` の和の構文木に変えます。構文木は `match` で漏れなく処理できます。

## plgg-highlight

コードブロックの言語名（`ts`・`tsx`・`js`・`json` など）を見て、コードを字句に分け、種類ごとのクラスを付けた `Html` を返します。対応していない言語は、エスケープしただけの `pre` と `code` になります。

## plgg-cms

公開するのは plggpress が作った静的なページのまま、編集と管理の機能を加えます。常時動くサーバーとして起動し、管理画面、コンテンツの検索と配信 API、OIDC による認証、メディアの管理を提供します。AI のエージェントが MCP で記事を読み書きすることもできます。

## 次に読む

- [AI](/packages/ai/)
