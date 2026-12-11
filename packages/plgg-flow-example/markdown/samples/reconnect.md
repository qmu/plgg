---
layout: sheet
description: 「接続先を変更」メニューから「接続先を切替」を押すと、Route の出力先が Live と Backup の間で切り替わります。
---

# 接続先の変更

```plgg-flow fill dsl tools=reconnect
node Input at -216 16
node Route at 8 16
node Live at 224 -80
node Backup at 216 80
Input -> Route
Route -> Live
```
