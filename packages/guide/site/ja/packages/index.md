# パッケージ

plgg はいくつものパッケージに分かれています。必要なものだけをインストールしてください。どのパッケージも `plgg` の型と関数の上に作られていて、`Result` と `Option` をそのままやり取りできます。

```plgg-flow
node Plgg at -276 -90 label "plgg"
node Tools at -110 -180 label "parser/kit/cli/test/bundle"
node View at -110 -90 label "view/board/flow"
node Sql at -170 0 label "sql/db-migration"
node Ai at -130 180 label "mcp/token-metering/foundry"
node Ir at 110 -180 label "plgg-ir-*"
node Http at 0 90 label "http/router/server/fetch/auth"
node Matic at 236 -90 label "plggmatic"
node Docs at 160 180 label "md/highlight/plggpress/cms"
Plgg -> Tools
Plgg -> View
Plgg -> Sql
Plgg -> Ai step
Tools -> Ir
Ir -> Matic
View -> Matic
View -> Http
Sql -> Http
Matic -> Docs
Http -> Docs
Ai -> Docs
```

図はパッケージの依存の層です。矢印は「先が元の上に作られている」ことを表し、左上の `plgg` が土台です。矢印をたどって先へ進むほど多くのパッケージに依存するので、必要な層の分だけ入れてください。

| パッケージ | 説明 |
| --- | --- |
| [plgg](/packages/plgg/) | 型、`Option`・`Result`、検証、合成 |
| [plgg-http](/packages/plgg-http/) | HTTP のリクエスト・レスポンス・エラーの型 |
| [plgg-server](/packages/plgg-server/) | HTTP サーバーのルーティングとハンドラー |
| [plgg-router](/packages/plgg-router/) | パスのパターンとクエリ文字列 |
| [plgg-fetch](/packages/plgg-fetch/) | 型付きの HTTP クライアント |
| [plgg-auth](/packages/plgg-auth/) | OIDC の ID プロバイダーと JOSE（JWK・JWS・JWT） |
| [plgg-sql](/packages/plgg-sql/) | パラメーター付き SQL と行の検証、トランザクション |
| [plgg-db-migration](/packages/plgg-db-migration/) | スキーマのマイグレーション |
| [plgg-view](/packages/plgg-view/) | Elm Architecture の画面と、サーバー側の描画 |
| [plggmatic](/packages/plggmatic/) | 列を並べる画面の UI フレームワーク |
| [plgg-flow](/packages/plgg-flow/) | 3D 座標を持つ有向グラフの表示と編集 |
| [plgg-board](/packages/plgg-board/) | 3D の座標・カメラ・投影の計算 |
| [plggpress](/packages/plggpress/) | Markdown から静的サイトを作る |
| [plgg-md](/packages/plgg-md/) | Markdown のパーサー |
| [plgg-highlight](/packages/plgg-highlight/) | コードの色付け |
| [plgg-cms](/packages/plgg-cms/) | コンテンツ管理と配信 API |
| [plgg-cli](/packages/plgg-cli/) | コマンドラインのプログラム |
| [plgg-test](/packages/plgg-test/) | テストランナー |
| [plgg-bundle](/packages/plgg-bundle/) | ライブラリのビルド |
| [plgg-parser](/packages/plgg-parser/) | パーサーコンビネーター |
| [plgg-mcp](/packages/plgg-mcp/) | MCP サーバー |
| [plgg-foundry](/packages/plgg-foundry/) | LLM による実行計画と実行 |
| [plgg-token-metering](/packages/plgg-token-metering/) | LLM のトークン数と料金 |
| [plgg-kit](/packages/plgg-kit/) | plgg のプロジェクトで使う外部ライブラリの窓口 |
| [plgg-ir-syntax](/packages/plgg-ir-syntax/) ほか `plgg-ir-*` | 言語や図の中間表現（構文・意味・図・証明） |

