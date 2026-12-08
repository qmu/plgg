---
layout: sheet
description: Ship を選んで「接続をたどる」を開くと、入力側に Stock と Payment、出力側に Notify が並びます。一覧から接続先へ移動し、「前の選択位置へ戻る」で元の位置に戻れます。
---

# 接続をたどる

```plgg-flow fill dsl tools=trace
node Order at -248 16
node Stock at -24 -80
node Payment at -32 80
node Ship at 192 16
node Notify at 376 16
Order -> Stock "在庫確認"
Order -> Payment "決済"
Stock -> Ship
Payment -> Ship
Ship -> Notify
```
