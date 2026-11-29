# 開発に参加する

plgg のソースは [GitHub](https://github.com/qmu/plgg) にあります。すべてのパッケージは一つのリポジトリ（モノレポ）にまとまっています。

## 準備

```sh
git clone https://github.com/qmu/plgg.git
cd plgg
npm install
sh scripts/build.sh
```

パッケージは互いに依存しているので、最初にすべてをビルドします。`packages/plgg` を変えたら、そのパッケージで `npm run build` を実行してください。ビルドし直すまで、他のパッケージからは新しい関数が見えません。

## 検査

| コマンド | 内容 |
| --- | --- |
| `node scripts/typecheck.ts` | すべてのパッケージの型検査 |
| `node scripts/typecheck.ts plgg-sql` | 指定したパッケージだけの型検査 |
| `scripts/test-plgg.sh` | テスト |
| `npx prettier --check .` | 書式の検査 |

テストの実行では型は検査されません。型検査は別に実行してください。

## コーディング規約

- `as`・`any`・`@ts-ignore` で型エラーを消してはいけません。型を絞り込むには、ガード、キャスター、`instanceof` を使います。
- ドメインのコードに `null`・`undefined` は書きません。`Option` を使います。
- ドメインのコードで `throw` しません。`Result` を返します。
- クラス、データに付けたメソッド、メソッドチェーンは使いません。データと関数だけで書き、`pipe` でつなぎます。
- 関数はできるだけ一つの式で書きます。`let` やループは、DOM の操作のように避けられないところだけで使い、理由をコメントに書きます。
- Prettier の `printWidth` は 50 です。縦に長いコードになりますが、手で詰めないでください。

## ドキュメント

このサイトのソースは `packages/guide` にあります。日本語は `site/ja`、英語は `site/en` です。

```sh
cd packages/guide
npm run dev     # 開発サーバー
npm run build   # ビルド
```

ビルドの前に、ページ内の TypeScript と JavaScript のコードブロックをすべて取り出し、型を検査してから実行します。動かない例があればビルドは失敗します。見出しにファイル名（`### \`todo-api.ts\``）を書いたコードブロックは、同じ言語の他の例からそのファイル名で読み込めます。
