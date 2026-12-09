# CLI リファレンス

`plggpress build` は静的ファイルを書き出し、`plggpress dev` はライブリロード付きの開発サーバーを起動します。次の例は原稿ディレクトリが `docs` にある場合です。

```sh
npx plggpress dev --contentDir docs --port 5173
npx plggpress build --contentDir docs --outDir dist
```

| オプション | 説明 |
| --- | --- |
| `--config <path>` | 設定ファイルのパス（`build` / `dev` 共通。既定は作業ディレクトリの `site.config.ts`） |
| `--contentDir <path>` | 原稿ディレクトリ（`build` / `dev` 共通。`build` の既定は作業ディレクトリ、`dev` は `docs/` があれば `docs/`、なければ作業ディレクトリ） |
| `--parts <path>` | パーツ登録ファイルのパス（`build` / `dev` 共通。省略時は設定ファイルと同じディレクトリの `site.parts.ts` を自動検出） |
| `--outDir <path>` | `build` の出力先ディレクトリ（既定は作業ディレクトリの `dist/`） |
| `--port <number>` | `dev` の待ち受け TCP ポート番号（既定は `5173`、`0` 指定時は空きポートを自動割り当て） |
| `--host <host>` | `dev` で許可する追加ホスト名（`dev.allowedHosts` に追加。バインド先 IP アドレスの指定ではありません） |
| `--watch-theme` | `dev` のファイル監視対象に plggpress 本体のソースを追加 |

## 編集内容をプレビュー・検証する

開発サーバーの起動中に既存の原稿を保存すると、開いているブラウザーのページが自動で再読み込みされます。`site.config.ts` を変更したときや新しい原稿ファイルを追加したときは、開発サーバーを再起動してください。公開前には `plggpress build` を実行してリンクとモデルを検証してください（[リンクとモデルの検証](/checks/)）。

環境変数 `OPENAI_API_KEY` を設定して `plggpress dev` を起動すると、ページ上に音声パネルが表示され、閲覧中の原稿の編集や指定した見出しへのスクロールを音声で指示できます。ブラウザーには短時間だけ有効な一時トークンのみが渡され、編集内容はローカルの Markdown ファイルに保存されます。この機能は開発サーバー専用であり、`plggpress build` で生成される静的ファイルには一切含まれません。
