---
layout: sheet
description: Result から Source に戻る接続を引いてみてください。rule acyclic を指定しているため、循環（ループ）を作る接続は禁止されます。
---

# 循環の防止

```plgg-flow fill dsl tools=cycles
rule acyclic
node Source at -200 -48
node Process at 32 16
node Result at 216 -48
Source -> Process
Process -> Result
```
