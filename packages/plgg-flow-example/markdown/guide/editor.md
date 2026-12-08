---
layout: sheet
description: 図と右側の DSL のどちらを編集しても、もう一方が即座に更新されます。編集内容はそのつどこのブラウザーに自動保存され、「DSL をダウンロード」でファイルとして保存できます。保存先はこのブラウザー内のみです。
---

# エディター

```plgg-flow editor fill dsl
node 書く at -290 0 width 170 height 56 label "DSL を書く"
node 描く at 0 0 width 170 height 56 label "図で確かめる"
node 残す at 290 0 width 170 height 56 label "ブラウザーに保存"
書く -> 描く
描く -> 残す "自動で保存"
```
