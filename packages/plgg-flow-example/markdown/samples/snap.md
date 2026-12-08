---
layout: sheet
description: ノードを動かしてから、ツールバーや DSL の snap を 8 に変えてください。snap off にするとグリッドの間にも自由に配置できます。
---

# グリッド吸着

```plgg-flow fill dsl tools=snap
snap 16
node Source at -200 -48
node Process at 32 16
node Result at 216 -48
Source -> Process
Process -> Result
```
