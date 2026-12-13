---
title: plgg-mcp を MCP 2026-07-28 の双方向（クライアント／サーバー）連携基盤へ育てる
status: active
---
## Why

corpd（Go）と hrns（Rust）、および plgg 上の TypeScript 製品（plgg-cms、plgg-flow など）を、MCP のクライアントとしてもサーバーとしても相互に連携させたい。既存の plgg-mcp はサーバー側の tools 中心で、クライアントを持たず、旧世代（initialize とセッション）の扱いも部分的である。最新仕様 2026-07-28 に追いつき、製品が MCP 連携を型付きで小さく足せる基盤にする。

## Decisions

- 設計は agy（Gemini 4 Carbon）と codex（GPT-6.3-Astra）に同じ依頼書（`.workaholic/mcp-design/brief.md`）で並行して依頼し、Claude が統合して計画を立てる（`.workaholic/mcp-design/plan.md`）。
- 実装は codex（GPT-6.2-Sol）が計画の段階ごとに行い、Claude が段階ごとに型検査・試験・差分を確認する。

## Verification

（実装後に記入）

## Follow-ups

（実装後に記入）
