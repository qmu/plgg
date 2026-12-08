# パッケージ一覧

plgg は用途ごとに独立したパッケージに分かれています。必要なものだけをインストールして使えます。すべてのパッケージは `plgg` の型と関数の上に構築されており、`Result` と `Option` をそのまま受け渡せます。

```plgg-flow
node Plgg at -288 0 label "基盤 (plgg)"
node Tools at -140 -120 label "開発ツール"
node View at -140 -40 label "UI と描画"
node Sql at -140 40 label "データベース"
node Ai at -140 120 label "AI"
node Ir at 24 -120 label "中間表現"
node Http at 24 0 label "サーバーとクライアント"
node Matic at 176 -80 label "plggmatic"
node Docs at 312 40 label "文書とサイト"
Plgg -> Tools
Plgg -> View
Plgg -> Sql
Plgg -> Ai
Tools -> Ir
Ir -> Matic
View -> Matic
View -> Http
Sql -> Http
Matic -> Docs
Http -> Docs
Ai -> Docs
```

パッケージ群の依存関係です。左端の `plgg` がすべての土台であり、矢印 `A → B` は「B が A の上に構築されている（B が A に依存する）」ことを表します。右へ進むほど下位の層を組み合わせて使うため、用途に必要なパッケージだけを導入してください。

| 分類 | パッケージ | 説明 |
| --- | --- | --- |
| 基盤 | [plgg](/packages/plgg/) | 基本型、`Option`・`Result`、キャスターによる検証、関数合成 |
| サーバーとクライアント | [plgg-http](/packages/plgg-http/) | HTTP のリクエスト・レスポンス・エラーの型と組み立て関数 |
| サーバーとクライアント | [plgg-server](/packages/plgg-server/) | Web 標準 `Request`/`Response` ベースの HTTP ルーターとハンドラー |
| サーバーとクライアント | [plgg-router](/packages/plgg-router/) | パスパターンの照合とクエリ文字列の型付きコーデック |
| サーバーとクライアント | [plgg-fetch](/packages/plgg-fetch/) | `Result` を返す型付き HTTP クライアント |
| サーバーとクライアント | [plgg-auth](/packages/plgg-auth/) | OIDC プロバイダー（OP）・RP と JOSE（JWK・JWS・JWT） |
| データベース | [plgg-sql](/packages/plgg-sql/) | パラメーター付き SQL、行の検証、トランザクション |
| データベース | [plgg-db-migration](/packages/plgg-db-migration/) | dbmate 互換のスキーママイグレーション |
| UI と描画 | [plgg-view](/packages/plgg-view/) | Elm Architecture によるブラウザー UI とサーバーサイド描画 |
| UI と描画 | [plggmatic](/packages/plggmatic/) | 列を横に並べるマルチカラム UI フレームワーク |
| UI と描画 | [plgg-flow](/packages/plgg-flow/) | 3D 座標を持つ有向グラフの表示と対話編集 |
| UI と描画 | [plgg-board](/packages/plgg-board/) | 3D 座標・カメラ操作・平行／透視投影と SVG 描画 |
| 文書とサイト | [plggpress](/packages/plggpress/) | Markdown から静的サイトを生成するドキュメントジェネレーター |
| 文書とサイト | [plgg-md](/packages/plgg-md/) | フロントマターと本文を構文木・`Html` に変換する Markdown パーサー |
| 文書とサイト | [plgg-highlight](/packages/plgg-highlight/) | TypeScript・JavaScript・JSON 向けシンタックスハイライト |
| 文書とサイト | [plgg-cms](/packages/plgg-cms/) | SQLite FTS5 インデックス・配信 API・管理画面・MCP 連携 |
| 開発ツール | [plgg-cli](/packages/plgg-cli/) | 型付きの引数解析を備えたコマンドラインツールキット |
| 開発ツール | [plgg-test](/packages/plgg-test/) | `Assertion` を値として返すテストランナー |
| 開発ツール | [plgg-bundle](/packages/plgg-bundle/) | TypeScript ライブラリ・アプリ向けバンドラーと開発サーバー |
| 開発ツール | [plgg-parser](/packages/plgg-parser/) | パーサーコンビネーター |
| AI | [plgg-kit](/packages/plgg-kit/) | LLM（OpenAI・Anthropic・Google）の構造化出力と Realtime API 一時キー発行 |
| AI | [plgg-mcp](/packages/plgg-mcp/) | MCP（Model Context Protocol）サーバーの基盤 |
| AI | [plgg-foundry](/packages/plgg-foundry/) | 登録した操作群に基づく LLM 実行計画の検証と実行 |
| AI | [plgg-token-metering](/packages/plgg-token-metering/) | LLM の入力トークン数計測と料金見積もり |
| 中間表現 | [plgg-ir-syntax](/packages/plgg-ir-syntax/) | 位置情報付き S 式の構文解析と正規形テキスト出力 |
| 中間表現 | [plgg-ir-language](/packages/plgg-ir-language/) | 静的型検査・スコープ解決を備えた小言語（方言）構築フレームワーク |
| 中間表現 | [plgg-ir-diagram](/packages/plgg-ir-diagram/) | ポートの型と参照を静的検査するテキスト図表言語 |
| 中間表現 | [plgg-ir-manifest](/packages/plgg-ir-manifest/) | エンティティ・集約・ビュー・アクションを記述するドメインマニフェスト方言 |
| 中間表現 | [plgg-ir-thesis](/packages/plgg-ir-thesis/) | 主張と反論の構造をモデル検査する論証方言 |
| 中間表現 | [plgg-ir-thesis-proof](/packages/plgg-ir-thesis-proof/) | `plgg-ir-thesis` を用いた反論の完全性と生存判定の証明実例 |
