---
layout: sheet
description: Gateway から出る接続をたどってください。接続の向きをもとに自動で階層が作られ、depth を指定すると各段に奥行きが付きます。
---

# 自動配置

```plgg-flow fill dsl
layout layered down depth
Web -> Gateway
Mobile -> Gateway
Gateway -> Auth
Gateway -> Orders
Gateway -> Catalog
Gateway -> Search
Auth -> Users
Users -> DB
Orders -> Payments
Orders -> Queue
Payments -> Ledger
Queue -> Mailer
Ledger -> Audit
Mailer -> Audit
Catalog -> Cache
Search -> Cache
Cache -> DB
Audit -> Gateway
DB -> Catalog
```
