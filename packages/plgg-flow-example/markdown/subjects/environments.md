---
layout: sheet
description: 本番と検証で同じサービスの区画を見比べてください。Billing と Ledger は本番環境にだけ配置されています。
---

# 環境ごとのサービス構成

```plgg-flow fill dsl tools=hidden
layout rooms
axis 層 画面 業務 データ
axis 環境 本番 検証
view y=層 z=環境
node Web 層=画面 環境=本番
node Auth 層=業務 環境=本番
node Orders 層=業務 環境=本番
node Billing 層=業務 環境=本番
node Users 層=データ 環境=本番
node Ledger 層=データ 環境=本番
node Web' 層=画面 環境=検証
node Auth' 層=業務 環境=検証
node Orders' 層=業務 環境=検証
node Users' 層=データ 環境=検証
Web -> Auth
Web -> Orders
Auth -> Users
Orders -> Billing
Billing -> Ledger
Web' -> Auth'
Web' -> Orders'
Auth' -> Users'
mark Billing Ledger
```
