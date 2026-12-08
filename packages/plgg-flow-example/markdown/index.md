# plgg-flow

plgg-flow は Markdown に書いた文章から図を描きます。箱の名前と接続を書くとビルドで図になります。箱にリンクを書くと、クリックしたときにそのページが右側に開きます。

```sh
npm install plgg-flow
```

図の元になる文章に、箱の名前と箱どうしの接続を書きます。下の図の箱をクリックすると、それぞれの説明が右側に開きます。

```plgg-flow
layout layered down
node "Markdown を書く" link "./guide/dsl.md"
node "ビルドで描く" link "./samples/layered.md"
node "ページで読む" link "./guide/gallery.md"
"Markdown を書く" -> "ビルドで描く"
"ビルドで描く" -> "ページで読む" "読み込み後"
```

自分で図を書くには、[DSL の構文](./guide/dsl.md)でノードと接続を一つずつ追加してください。位置を自動で決めたいときは[自動配置](./samples/layered.md)、数値や時間を表したいときは[グラフの選び方](./guide/charts.md)から始められます。

[図の実例](./guide/gallery.md)では、同じノードと接続で奥行き、入れ子、入力の合計を表します。図を自分の Markdown ページに載せる手順は [plggpress のドキュメント](https://plggpress.qmu.co.jp/sheets/)で読めます。

図から別の資料へ進むときも、このページを左に残して読めます。ライブラリの使い方は [plgg](https://plgg.qmu.co.jp/)、アプリの画面定義は [plggmatic](https://plggmatic.qmu.co.jp/)、コーディングエージェントの操作は [hrns](https://hrns.qmu.co.jp/) の各サイトにあります。
