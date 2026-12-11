# 図を載せる

手順とあわせて図を見せるには、Markdown のコードブロックに `plgg-flow` を指定します。次の図は下書きから公開までの流れを表しています。初期状態の図はビルド時に HTML として描画されるため、JavaScript を無効にした環境でも閲覧できます。

```plgg-flow
node Draft at -180 0
node Review at 0 0
node Publish at 180 0
Draft -> Review
Review -> Publish
```

同じ図を自分のページに載せるには、次のコードブロックをコピーしてください。ノードの座標、ラベル、接続のスタイルは [plgg-flow の DSL ガイド](https://plgg-flow.qmu.co.jp/guide/dsl/)を参照してください。

~~~~markdown
```plgg-flow
node Draft at -180 0
node Review at 0 0
node Publish at 180 0
Draft -> Review
Review -> Publish
```
~~~~

## ノードから関連ページを開く

本文中に埋め込んだ図は閲覧専用です。視点の回転や拡大・縮小はできますが、ノードの移動や選択はできません。ノードに `link "リンク先"` を指定すると、クリックしたときにリンク先のページが右側の列に開きます。リンク先は Markdown のリンクと同様に、原稿ファイルからの相対パスまたはサイトのルートからのパスで指定します。

```plgg-flow
node Draft at -180 0 link "./index.md"
node Review at 0 0 link "./parts.md"
node Publish at 180 0
Draft -> Review
Review -> Publish
```

読者がノードを移動したり図を編集したりできるようにするには、コードブロックの開始行を `plgg-flow edit` にします。

## 図を列いっぱいに広げる

フロントマター（先頭の YAML）に `layout: sheet` を指定すると、図を主役にしたシートレイアウトになります。`description` に操作のヒントを添え、コードブロックの開始行を `plgg-flow fill dsl tools=routes,snap` に変更してください。図が列いっぱいに広がり、DSL ソースの編集、接続の経路切り替え、グリッドスナップの操作ボタンが表示されます。ブラウザー上で試した変更をサイトに反映するには、Markdown 原稿を更新して再ビルドします。

```yaml
---
layout: sheet
description: ノードを動かすと、接続の経路が追従して変わります。
---
```

シートレイアウトでは、最初の `fill` 付きパーツより後に書いた本文は表示されません。操作説明や関連ページへのリンクは図の前に配置してください。

もう 1 つの組み込みパーツである `plgg-diagram` は、ノードに入出力ポートを持つ図に使えます。独自のコードブロックを追加する方法は、[パーツを登録する](/parts/)を参照してください。
