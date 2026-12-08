---
layout: sheet
description: 「名前を編集」メニューの「表示名」欄で中央のノードに新しい表示名を付けてください。接続が参照する ID は Process のまま保たれます。
---

# ノードの表示名を編集

```plgg-flow fill dsl tools=rename
node Source at -200 -48
node Process at 32 16
node Result at 216 -48
Source -> Process
Process -> Result
```
