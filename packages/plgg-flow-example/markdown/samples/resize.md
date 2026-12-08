---
layout: sheet
description: 「サイズ変更」メニューの「Process の幅」を変えると Process の左右の端が広がります。接続の端点が新しいノード幅にどう追従するか確認してください。
---

# ノードのリサイズ

```plgg-flow fill dsl tools=resize
node Source at -200 -48
node Process at 32 16
node Result at 216 -48
Source -> Process
Process -> Result
```
