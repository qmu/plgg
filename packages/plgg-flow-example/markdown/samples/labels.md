---
layout: sheet
description: 「ラベル」メニューの「分岐条件」欄に文字を入力してください。接続先ノードの名前を変えずに、接続の上に条件ラベルを表示できます。
---

# エッジのラベル

```plgg-flow fill dsl tools=labels
node Input at -216 16
node Route at 8 16
node Live at 224 -80
node Backup at 216 80
Input -> Route
Route -> Live
```
