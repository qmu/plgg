# plgg-flow

`plgg-flow` は Markdown に書いたテキストから対話的な図を描画します。ノードの名前と接続を書くだけでビルド時に図が生成されます。ノードにリンクを設定すると、クリックしたときにリンク先のページが右側の列に開きます。

```sh
npm install plgg-flow
```

図のソースには、ノードの名前とノードどうしの接続を記述します。下の図のノードをクリックすると、それぞれの説明ページが右側に開きます。

```plgg-flow
layout layered down
node "Markdown を書く" link "./guide/dsl.md"
node "ビルドで描く" link "./guide/camera.md"
node "ページで読む" link "./guide/gallery.md"
"Markdown を書く" -> "ビルドで描く"
"ビルドで描く" -> "ページで読む" "読み込み後"
```

自分で図を書くには、[DSL の構文](./guide/dsl.md)を参考にノードと接続を 1 つずつ追加してください。位置を自動で整列したいときは[自動配置](./samples/layered.md)、数値や時間を可視化したいときは[チャートの選び方と構文](./guide/charts.md)から始められます。

[3 つの図を読む](./guide/gallery.md)では、同じノードと接続の仕組みで奥行き、グループの入れ子、入力値の合計を表します。図を自分の Markdown ページに組み込む手順は [plggpress のドキュメント](https://plggpress.qmu.co.jp/sheets/)で解説しています。

図から別のページへ進むときも、このページを左側の列に残したまま読み進められます。コアライブラリの使い方は [plgg](https://plgg.qmu.co.jp/)、UI コンポーネントと画面定義は [plggmatic](https://plggmatic.qmu.co.jp/)、コーディングエージェント向けハーネスは [hrns](https://hrns.qmu.co.jp/) の各サイトを参照してください。
