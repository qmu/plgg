# パッケージ

plgg はいくつものパッケージに分かれています。必要なものだけをインストールしてください。どのパッケージも `plgg` の型と関数の上に作られていて、`Result` と `Option` をそのままやり取りできます。

| パッケージ | 説明 | ページ |
| --- | --- | --- |
| `plgg` | 型、`Option`・`Result`、検証、合成 | [plgg](/packages/plgg/) |
| `plgg-http` | HTTP のリクエスト・レスポンス・エラーの型 | [サーバーとクライアント](/packages/server/) |
| `plgg-server` | HTTP サーバーのルーティングとハンドラー | [サーバーとクライアント](/packages/server/) |
| `plgg-router` | パスのパターンとクエリ文字列 | [サーバーとクライアント](/packages/server/) |
| `plgg-fetch` | 型付きの HTTP クライアント | [サーバーとクライアント](/packages/server/) |
| `plgg-auth` | OIDC の ID プロバイダーと JOSE（JWK・JWS・JWT） | — |
| `plgg-sql` | パラメーター付き SQL と行の検証、トランザクション | [データベース](/packages/sql/) |
| `plgg-db-migration` | スキーマのマイグレーション | [データベース](/packages/sql/) |
| `plgg-view` | Elm Architecture の画面と、サーバー側の描画 | [画面](/packages/view/) |
| `plggmatic` | 列を並べる画面の UI フレームワーク | [画面](/packages/view/#plggmatic) |
| `plgg-flow` | 3D 座標を持つ有向グラフの表示と編集 | [画面](/packages/view/#plgg-flow) |
| `plgg-board` | 3D の座標・カメラ・投影の計算 | [画面](/packages/view/#plgg-flow) |
| `plggpress` | Markdown から静的サイトを作る | [文書とサイト](/packages/docs/) |
| `plgg-md` | Markdown のパーサー | [文書とサイト](/packages/docs/#plgg-md) |
| `plgg-highlight` | コードの色付け | [文書とサイト](/packages/docs/#plgg-highlight) |
| `plgg-cms` | コンテンツ管理と配信 API | [文書とサイト](/packages/docs/#plgg-cms) |
| `plgg-cli` | コマンドラインのプログラム | [開発ツール](/packages/tools/) |
| `plgg-test` | テストランナー | [開発ツール](/packages/tools/#plgg-test) |
| `plgg-bundle` | ライブラリのビルド | [開発ツール](/packages/tools/#plgg-bundle) |
| `plgg-parser` | パーサーコンビネーター | [開発ツール](/packages/tools/#plgg-parser) |
| `plgg-mcp` | MCP サーバー | [AI](/packages/ai/) |
| `plgg-foundry` | LLM による実行計画と実行 | [AI](/packages/ai/#plgg-foundry) |
| `plgg-token-metering` | LLM のトークン数と料金 | [AI](/packages/ai/#plgg-token-metering) |
| `plgg-kit` | plgg のプロジェクトで使う外部ライブラリの窓口 | — |
| `plgg-ir-*` | 言語や図の中間表現（構文・意味・図・証明） | — |

ページの無いパッケージは、[GitHub の各パッケージの README](https://github.com/qmu/plgg/tree/main/packages) を見てください。
