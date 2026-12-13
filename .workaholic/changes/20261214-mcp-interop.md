---
title: plgg-mcp を MCP 2026-07-28 の双方向（クライアント／サーバー）連携基盤へ育てる
status: done
---
## Why

corpd（Go）と hrns（Rust）、および plgg 上の TypeScript 製品（plgg-cms、plgg-flow など）を、MCP のクライアントとしてもサーバーとしても相互に連携させたい。既存の plgg-mcp はサーバー側の tools 中心で、クライアントを持たず、旧世代（initialize とセッション）の扱いも部分的だった。corpd の 2025-06-18 固定クライアントは plgg-mcp に initialize で拒否され、新しいクライアントは hrns の -32002 応答で判定に失敗する状態だった。最新仕様 2026-07-28 に追いつき、製品が MCP 連携を型付きで小さく足せる基盤にする。

## Decisions

- 設計は agy（Gemini 4 Carbon）と codex（GPT-6.3-Astra）に同じ依頼書で並行して依頼し（依頼書と両案は非公開の corpd 内部に触れるため、このリポジトリには置かない）、Claude が統合して計画を立てた（`.workaholic/mcp-design/plan.md`、両案の相違点の裁定表を含む）。
- 実装は codex（GPT-6.2-Sol）が 6 段階に分けて行い、Claude が段階ごとに型検査・試験・禁止構文の走査・差分の確認をしてコミットした（記録は `.workaholic/mcp-design/progress.md`）。
- plgg-mcp を 0.2.0 に上げ、実行時依存は `plgg` だけに保つ。入口は `.`（可搬）、`./web`（Fetch のサーバーとクライアント、WebCrypto）、`./node`（stdio と子プロセス）。`runStdioServer` は `plgg-mcp/node` へ移した（破壊的変更。plgg-flow は移行済み）。
- 対応版は 2026-07-28（無状態）、2025-11-25 と 2025-06-18（initialize による旧方式）。サーバーは旧方式でも既定ではセッション ID を発行しない（corpd と hrns のクライアントは任意扱い）。

### 範囲の見極め

- 最低限（実装済み）：厳密な JSON-RPC、per-request `_meta`、`resultType`、キャッシュ指示、`server/discover`、旧 handshake と ping、新しいエラー番号、Streamable HTTP（Origin、ヘッダーの写し、`Mcp-Param-*`、JSON と SSE、取り消し）と stdio、tools と resources、版の自動判定と固定を備えたクライアント（HTTP、stdio、プロセス内）、ページ送り、MRTR の往復、認証の差し込み口、既存 API の互換。
- 任意（実装済み）：prompts、リソーステンプレート、MCP Apps 補助、OTel `_meta`、サーバー側 MRTR（AES-256-GCM で封じた一回限りの requestState）、進捗とログの通知、`subscriptions/listen`、RFC 9728 の保護リソースメタデータと `WWW-Authenticate` の解析。
- 積み残し：Tasks 拡張、`completion/complete`、2024-11-05 の HTTP+SSE（検出して型付きエラーにするだけ）、サーバーが Roots／Sampling／Logging を発行すること、URL 方式の elicitation、MCP Apps の表示側、OAuth のログイン一式（PKCE、iss 検証、CIMD／DCR、トークン保管）、JSON Schema 2020-12 の汎用検証、複数インスタンス向けの永続ストア（差し込み口のみ用意）。

## Verification

Node 24.11.1 で確認した。

- `node scripts/typecheck.ts plgg-mcp plgg-flow plgg-cms`：3 パッケージとも問題なし。
- `plgg-mcp` の試験 97 件、`plgg-flow` 401 件、`plgg-cms` 522 件、すべて成功。
- `npm run test:interop`（組み上がったパッケージに対する実プロセス試験）：6 件成功、失敗と省略なし。
  - plgg クライアント → 実際の `hrns mcp`（stdio）：discover が -32002 で返り 2025-11-25 に切り替わり、ツール一覧、ファイル読み取り、`../` の拒否、終了まで通った。
  - corpd の `business_mcp_http.go` の通信を移植した Go クライアント → plgg サーバー（ループバック HTTP）：2025-06-18 の initialize、202、1 ページのツール一覧と `readOnlyHint`、`structuredContent` の照合を、JSON と SSE の両方で確認した。
  - plgg クライアント → 組み上がった plgg-flow のコマンド：`draw_flow` と `ui://` の画面リソース。
  - plgg クライアント（自動）→ plgg の Fetch サーバー：initialize なしの 2026-07-28。
- `scripts/gate-vendor-boundary.sh`、`scripts/gate-readme.sh` 成功。`as`／`any`／`ts-ignore` は新しいコードに無い。

## Follow-ups

- corpd 側：外部 MCP 接続の protocolVersion を 2025-06-18 に固定しているので、plgg 製の 2026-07-28 サーバーとはこのままでつながる。2026-07-28 へ広げるかは corpd 側の判断。
- hrns 側：stdio サーバーは `server/discover` に -32002 を返す。plgg クライアントは吸収済みだが、hrns が `server/discover` に応じれば 2026-07-28 で直接つながる。
- plgg-cms の公開 MCP 入口を新しい `toMcpFetch` に載せ替える（今は互換の `dispatchHttp` 経由で動作）。
- 上の「積み残し」、特に OAuth のログイン一式（`plgg-mcp-oauth` として別変更）。
- plgg-mcp 0.2.0 の npm 公開（リリース手順で）。
