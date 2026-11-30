# plgg-cms

> **UNSTABLE** - Experimental study work. Part of the [plgg monorepo](../../README.md).

The **dynamic content-management surface** that pairs with
the [plggpress](../plggpress/) static-site generator. Where
plggpress renders the public reader path (SSG/CDN), plgg-cms
is the always-on half: content indexing and query services,
an admin UI, a read-only content delivery API, OIDC auth,
content editing, media, stakeholder submission, ops, MCP
protocol/tools, and the agent surfaces —
composed onto plggpress's generic web-application seam
(`plggpress/framework`) and served as a persistent
`node:http` instance via the `plgg-cms` bin.

## Why this package exists

plggpress split its two concerns into two packages so the
static-site generator can be consumed (and published) on its
own. plgg-cms holds the dynamic surface and owns the former
content package source internally under `src/content/`. The
MCP **protocol substrate** lives in its own package,
[plgg-mcp](../plgg-mcp/) (re-extracted by ticket
`20260716000445` so `node:sqlite` never reaches a consumer
that registers its own tools); plgg-cms keeps the
content-coupled **tools** under `src/mcpProtocol/Tools/` and
re-exports both, so its surface is unchanged. The dependency
direction is one-way: plgg-cms depends on plggpress and
plgg-mcp; neither depends on plgg-cms.

## Surface

- `plgg-cms` bin — the `serve` command: loads `site.config.ts`
  once and mounts the composed served app (`/`, `/api`,
  `/admin`, `/auth`, `/mcp`) on a persistent `node:http`
  instance.
- `contentApi` — the read-only delivery API (a thin
  `plgg-server` Web sub-app over `src/content/`'s in-process
  query functions).
- `src/content/` — the rebuildable SQLite content index,
  collection/query functions, editing/media/stakeholder
  stores, and RAG search helpers.
- `src/mcpProtocol/` — the content MCP tools plus a compat
  barrel re-exporting the [plgg-mcp](../plgg-mcp/) protocol
  core (tool registry, JSON-RPC framing, transports).
- `pressServeWeb` / `pressServeWebWithAuth` — the served-app
  factory the `serve` bin and consumers compose.

## Development

Standard plgg monorepo runners: `scripts/tsc-plgg.sh`,
`scripts/test-plgg.sh`, and `scripts/check-all.sh` cover this
package alongside the rest.

## qmu.co.jp 公開 MCP の配備

公開 MCP は匿名・読み取り専用です。Node 24（検証版 24.11.1）と SQLite FTS5 を使います。OAuth やセッション用ストアは不要です。公開用プロセスは原稿や CMS の資格情報を必要としません。

同じリビジョンの docs と qmu サイトのクリーンビルド成果物を用意してください。期待件数にはそのリリースの公開記事一覧の件数を使います。索引ビルドにも Node 24 を使用します。外形監視には Bash、curl、jq が必要です。以下はモノレポ直下で実行します。

```sh
export MCP_EXPECTED_COUNT=228
cms=packages/plgg-cms
"$cms/scripts/index-release.sh" build public.sqlite \
  ~/projects/qmu-co-jp/docs ~/projects/qmu-co-jp/packages/site/dist \
  https://qmu.co.jp "$MCP_EXPECTED_COUNT"
docker build -f "$cms/Dockerfile" -t qmu-public-mcp:release .
docker run --read-only --cap-drop ALL --security-opt no-new-privileges \
  -e MCP_EXPECTED_COUNT -e MCP_ORIGINS=https://qmu.co.jp \
  -p 127.0.0.1:8080:8080 qmu-public-mcp:release
```

Cloudflare Tunnel の ingress でホストを `mcp.qmu.co.jp`、パスを `^/mcp$`、転送先を `http://127.0.0.1:8080` に設定し、最後の ingress に `http_status:404` を指定します。Cloudflare で送信元単位のレート制限を設定し、MCP の POST 応答をキャッシュ対象外にします。内部監視はローカルの `GET /health` が 200 であることを確認します。公開後は次の外形監視を定期実行し、終了コードが非ゼロなら通知します。

```sh
packages/plgg-cms/scripts/probe.sh https://mcp.qmu.co.jp/mcp
```

索引切替は新しいイメージを起動し、内部 readiness と外形監視を通してから転送先を切り替えます。切り戻しには前のイメージと期待件数を使います。ファイル配備の場合は `index-release.sh rollback public.sqlite 前版の期待件数` の後に MCP プロセスを再起動します。実行中のプロセスは起動時に開いた索引を使い続けます。

Workers + D1 は将来の移行候補です。移行判断には日本語 trigram の検索結果・順位・短い語の応答時間と、索引リリースの切り戻し手順を現行環境と比較します。
