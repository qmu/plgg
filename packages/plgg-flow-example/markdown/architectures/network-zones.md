---
layout: sheet
description: インターネットから内部ゾーンへ向かう経路が DMZ のどの機器を通るか、管理ゾーンからの経路と見比べてください。
---

# ネットワークのゾーン分離

```plgg-flow fill dsl tools=hidden
layout layered down
axis ゾーン インターネット DMZ 内部 管理
node 利用者 ゾーン=インターネット
node 外部サービス ゾーン=インターネット
node 外側FW ゾーン=DMZ
node 公開Web ゾーン=DMZ
node メール中継 ゾーン=DMZ
node 内側FW ゾーン=内部
node 業務サーバ ゾーン=内部
node 社内DB ゾーン=内部
node 踏み台 ゾーン=管理
node 監視サーバ ゾーン=管理
利用者 -> 外側FW
外部サービス -> 外側FW
外側FW -> 公開Web
外側FW -> メール中継
公開Web -> 内側FW
メール中継 -> 内側FW
内側FW -> 業務サーバ
業務サーバ -> 社内DB
踏み台 -> 業務サーバ
踏み台 -> 社内DB
監視サーバ -> 公開Web
監視サーバ -> 業務サーバ
```
