---
layout: sheet
description: 「グループ一覧」から「グループ一覧を開く」を押し、Company 配下の Sales や Dev の中をたどってください。ノードを選ぶと図の中央に表示されます。
---

# グループ一覧

```plgg-flow fill dsl tools=outline
node Company at 0 0 group height 192 width 512
node Sales at -128 16 16 group in Company height 96 width 224
node Dev at 128 16 16 group in Company height 96 width 224
node Alice at -168 32 32 in Sales
node Bob at -80 32 32 in Sales
node Carol at 88 32 32 in Dev
node Dave at 176 32 32 in Dev
Alice -> Carol
Bob -> Dave
```
