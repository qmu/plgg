# ビルドと公開

`npx plggpress build --contentDir docs --outDir dist` を実行すると、[リンクとモデルの検証](/checks/)を通過したすべてのページが `dist` に書き出されます。出力先ディレクトリはビルドのたびに作り直されるため、専用の出力ディレクトリを指定してください。`docs/public` 内の静的ファイルはそのまま出力先にコピーされ、`404.html` と、ページ内で使用したパーツ用の JavaScript もあわせて出力されます。

このドキュメントサイト自身は、`packages/plggpress` で `npm run build:site` を実行してビルドしています。先に日本語版を `dist-site` に出力し、続けて英語版を `dist-site/en` に出力します。順序を逆にすると、ルート（`dist-site`）のビルド時に `dist-site/en` が消去されるため注意してください。デプロイ対象は両言語が入った `dist-site` です。

## Cloudflare に配信する

このサイトは Cloudflare Workers の静的アセット配信で公開しています。自分のサイトの `dist` を配信するには、ビルドを実行したディレクトリに次のような `wrangler.jsonc` を作成します。`name` は自分の Worker 名に変更してください。

```json
{
  "name": "field-handbook",
  "compatibility_date": "2026-08-01",
  "assets": {
    "directory": "./dist",
    "html_handling": "auto-trailing-slash",
    "not_found_handling": "404-page"
  }
}
```

Wrangler でデプロイ先のアカウントにログインし、ビルド後に `npx wrangler deploy` を実行します。独自ドメインを割り当てる場合は、`routes` に `pattern` と `custom_domain: true` を設定します。

## iframe 埋め込み許可ヘッダーを配信に反映する

`embedders` に相手サイトのオリジンを登録してビルドすると、出力先の `_headers` ファイルに `/*` 向けの `Content-Security-Policy: frame-ancestors 'self' …` が生成されます。`public/_headers` が存在する場合は、その内容をコピーした末尾にルールが追記されます。ルート（`/`）向けに生成された `_headers` のルールは `/en/` 配下にも適用されます。

デプロイ後は、ブラウザーの開発者ツール（ネットワークパネル）で HTML のレスポンスヘッダーを確認してください。`_headers` ファイルを解釈しないホスティング環境では、同等のレスポンスヘッダーをサーバーや CDN 側で設定する必要があります。リンク元と埋め込み先の双方で必要な設定は、[サイトをつなぐ](/joining/)を参照してください。
