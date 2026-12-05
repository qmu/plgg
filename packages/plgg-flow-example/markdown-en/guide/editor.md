---
layout: sheet
description: Edit the diagram or the DSL beside it and the other follows. Every edit is saved in this browser only; Download source saves the DSL.
---

# Editor

```plgg-flow editor fill dsl
node Write at -290 0 width 170 height 56 label "Write the DSL"
node Draw at 0 0 width 170 height 56 label "Check the diagram"
node Keep at 290 0 width 170 height 56 label "Keep it in the browser"
Write -> Draw
Draw -> Keep "saved as you go"
```
