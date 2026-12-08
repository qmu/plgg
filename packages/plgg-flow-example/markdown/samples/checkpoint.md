---
layout: sheet
description: 「スナップショット」の「現在の状態を保存」を押し、ノードを動かしてから「保存状態を復元」を押してください。保存状態はこのページを開いている間保持されます。
---

# スナップショット

```plgg-flow fill dsl tools=snapshots
node Source at -200 -48
node Process at 32 16
node Result at 216 -48
Source -> Process
Process -> Result
```
