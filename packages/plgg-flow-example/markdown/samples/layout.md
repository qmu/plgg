---
layout: sheet
description: ノードを動かしてから「配置」メニューの「階層を自動配置」や「放射状配置」「接続順に奥行きを割り当て」を押すと、接続関係をもとに図を並べ直せます。
---

# 階層レイアウト

```plgg-flow fill dsl tools=layout
node Input at -152 -80
node Route at 168 -80
node Live at -160 80
node Backup at 152 80
Input -> Route
Route -> Live
```
