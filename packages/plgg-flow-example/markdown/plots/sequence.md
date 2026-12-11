---
layout: sheet
description: 接続を書いた順に上から下へ時系列で読みます。注文API から決済への要求と、決済から注文API への応答の流れを追ってみてください。
---

# 処理の順序とやりとり（シーケンス図）

```plgg-flow fill dsl
layout sequence
axis 領域 利用者側 サーバー側
node 利用者 領域=利用者側
node 画面 領域=利用者側
node 注文API 領域=サーバー側
node 決済 領域=サーバー側
node 注文DB 領域=サーバー側
利用者 -> 画面 "注文する"
画面 -> 注文API "POST /orders"
注文API -> 決済 "与信"
決済 -> 注文API "承認"
注文API -> 注文DB "保存"
注文API -> 画面 "201 Created"
画面 -> 利用者 "完了を表示"
```
