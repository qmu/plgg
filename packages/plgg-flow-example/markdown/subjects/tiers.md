---
layout: sheet
description: 強調された Report からの接続は業務層を経由せず、画面層から直接 Sales データを参照しています。ほかの画面の経路と比較してください。
---

# Web サービスの 3 層構造

```plgg-flow fill dsl tools=hidden
layout layered down
axis 層 画面 業務 データ
node Web 層=画面
node Mobile 層=画面
node Report 層=画面
node Auth 層=業務
node Orders 層=業務
node Billing 層=業務
node Users 層=データ
node Sales 層=データ
node Ledger 層=データ
Web -> Auth
Mobile -> Auth
Web -> Orders
Mobile -> Orders
Auth -> Users
Orders -> Billing
Orders -> Sales
Billing -> Ledger
Report -> Sales
mark "Report -> Sales"
```
