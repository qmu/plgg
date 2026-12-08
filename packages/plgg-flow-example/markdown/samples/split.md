---
layout: sheet
description: ツールバーの「接続の途中に挿入」を押すと、Source から Process への接続が 2 本に分かれ、新しいノードを経由します。
---

# エッジへのノード挿入

```plgg-flow fill dsl tools=split
node Source at -200 -48
node Process at 32 16
node Result at 216 -48
Source -> Process
Process -> Result
```
