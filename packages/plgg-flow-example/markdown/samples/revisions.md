---
layout: sheet
description: ノードを選んで「編集履歴」の「履歴を追う」を押し、位置や表示名を変更してください。そのノードに対する変更履歴を時系列で確認できます。
---

# 編集履歴

```plgg-flow fill dsl tools=revisions
node Draft at -216 16
node Review at 24 16
node Publish at 224 16
Draft -> Review
Review -> Publish
```
