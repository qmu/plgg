---
layout: sheet
description: rule max-outputs 1 により出力は各ノード 1 本までに制限されています。Input の既存接続をダブルクリックで削除してから、Input と Backup をつないでみてください。
---

# 出力数の制限

```plgg-flow fill dsl tools=limit
rule max-outputs 1
node Input at -216 16
node Route at 8 16
node Live at 224 -80
node Backup at 216 80
Input -> Route
Route -> Live
```
