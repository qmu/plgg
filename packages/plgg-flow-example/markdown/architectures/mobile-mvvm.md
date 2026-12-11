---
layout: sheet
description: 各画面から ViewModel を経由し、API通信や端末DB を担うデータ源まで依存関係をたどれます。
---

# モバイルアプリ（MVVM）

```plgg-flow fill dsl tools=hidden
layout layered down
axis 層 View ViewModel リポジトリ データ源
node 一覧画面 層=View
node 詳細画面 層=View
node 設定画面 層=View
node 一覧VM 層=ViewModel
node 詳細VM 層=ViewModel
node 設定VM 層=ViewModel
node 商品リポジトリ 層=リポジトリ
node 設定リポジトリ 層=リポジトリ
node API通信 層=データ源
node 端末DB 層=データ源
node 設定ファイル 層=データ源
一覧画面 -> 一覧VM
詳細画面 -> 詳細VM
設定画面 -> 設定VM
一覧VM -> 商品リポジトリ
詳細VM -> 商品リポジトリ
設定VM -> 設定リポジトリ
商品リポジトリ -> API通信
商品リポジトリ -> 端末DB
設定リポジトリ -> 設定ファイル
```
