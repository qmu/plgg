---
layout: sheet
description: 正面からは重なって見える North と South の接続に注目してください。⌘（Ctrl）+ドラッグで視点を回すか、ツールバーの「立体」を押すと奥行きの違いが分かります。
---

# 立体交差

```plgg-flow fill dsl tools=views,hidden
node North at -216 -112 160
node South at -216 112 -150
node Upper at 232 -112 -150
node Lower at 232 112 160
North -> Lower
South -> Upper
North -> Upper
South -> Lower
```
