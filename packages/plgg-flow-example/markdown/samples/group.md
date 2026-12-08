---
layout: sheet
description: Team をドラッグすると、内側の Design とその中の Review も一緒に移動します。グループを選んで「グループを折りたたむ」や「配下を整理」も試せます。
---

# グループとネスト

```plgg-flow fill dsl tools=group
node Team at -80 0 group height 192 width 384
node Design at -160 0 48 group in Team height 96 width 160
node Build at 40 16 32 in Team
node Review at -152 16 96 in Design
node External at 304 16
Team -> Design
Team -> Build
Build -> External
Review -> External
```
