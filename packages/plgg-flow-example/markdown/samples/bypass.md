---
layout: sheet
description: 「中間ノードを削除」メニューの「Process をバイパス」を押してください。前後の接続がつなぎ直され、Source から Result に直接つながります。
---

# 中間ノードの削除

```plgg-flow fill dsl tools=bypass
node Source at -200 -48
node Process at 32 16
node Result at 216 -48
Source -> Process
Process -> Result
```
