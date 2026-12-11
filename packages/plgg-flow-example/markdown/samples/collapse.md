---
layout: sheet
description: 「分岐の折りたたみ」から「折りたたむ」を押すと Route の下流にある Live と Backup が隠れます。「展開」を押すと元の配置で再表示されます。
---

# 分岐の折りたたみ

```plgg-flow fill dsl tools=collapse
node Input at -216 16
node Route at 8 16
node Live at 224 -80
node Backup at 216 80
Input -> Route
Route -> Live
Route -> Backup
```
