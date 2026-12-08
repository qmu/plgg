---
layout: sheet
description: 強調された store から view へ向かう接続に注目してください。基盤層から画面層へ逆向きにまたぐ依存を見つけられます。
---

# モジュールの依存関係

```plgg-flow fill dsl tools=hidden
layout layered down
axis 層 画面 業務 基盤
node pages 層=画面
node view 層=画面
node forms 層=画面
node orders 層=業務
node billing 層=業務
node rules 層=業務
node store 層=基盤
node http 層=基盤
node log 層=基盤
pages -> view
pages -> forms
view -> orders
forms -> orders
forms -> billing
orders -> rules
billing -> rules
orders -> store
billing -> http
rules -> log
store -> view
mark "store -> view"
```
