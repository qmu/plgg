---
layout: sheet
description: ツールバーの「ミニマップ」を開き、マップ上の丸印をクリックしてください。図全体の位置関係を確かめながら、目的のノードを中央に呼び出せます。
---

# ミニマップ

```plgg-flow fill dsl tools=minimap
node Input at -216 16
node Route at 8 16
node Live at 224 -80
node Backup at 216 80
Input -> Route
Route -> Live
```
