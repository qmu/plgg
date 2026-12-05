---
layout: sheet
description: 図と右の DSL のどちらを編集しても、もう一方が変わります。編集はそのたびにこのブラウザに保存され、「ソースを保存」で DSL をダウンロードできます。保存先はこのブラウザだけです。
---

# エディター

```plgg-flow editor fill dsl
node 書く at -290 0 width 170 height 56 label "DSL を書く"
node 描く at 0 0 width 170 height 56 label "図で確かめる"
node 残す at 290 0 width 170 height 56 label "ブラウザに残す"
書く -> 描く
描く -> 残す "自動で保存"
```
