---
layout: sheet
description: 「アニメーション」メニューの「再生」を押して Source から Result へ流れる向きを確認し、「停止」で通常の表示と見比べてください。
---

# フローのアニメーション

```plgg-flow fill dsl tools=motion
node Source at -200 -48
node Process at 32 16
node Result at 216 -48
Source -> Process
Process -> Result
```
