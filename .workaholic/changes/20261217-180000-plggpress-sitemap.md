---
title: plggpress の canonical を各ページの URL にし、sitemap を出す
status: done
---
## Why

plggpress は、どのページの `<link rel="canonical">` もサイトのトップ（`href(base)("/")`、つまり `/` か `/en/`）にしていた。全ページが「自分はトップの重複」と宣言していたことになり、Search Console（qmu.co.jp のドメイン プロパティ）の「代替ページ（適切な canonical タグあり）」199 件の原因とみられる。また plggpress は sitemap を出さず、製品のサブドメイン（plgg・plggpress・plggstrap・plgg-flow ほか）はどれも `sitemap.xml` が 404 だった。qmu.co.jp と handbook だけが、サイト側のビルド・スクリプトで独自に sitemap を書いていた。

## Decisions

- canonical は、そのページ自身の URL にする。出力は `<route>/index.html` で、ホストは末尾スラッシュ付きで配信するので、末尾スラッシュの無いルート（データ・ページの `/api/x`）にも付ける。ルートを持たない文書（404）は canonical を出さず、代わりに `<meta name="robots" content="noindex">` を出す。
- サイトの公開 URL を設定 `url`（`https://…`、パス無し。既存の `asOrigin` で検証）として足す。あれば canonical を絶対 URL にし、sitemap を書く。無ければ canonical はルート相対で、sitemap は書かない（既存のサイトはそのまま）。
- 製品サイトは言語ごとに `plggpress build` を別々に回す（`dist` と `dist/en`）ため、各ビルドは自分のページを `sitemap-pages.xml` に書き、ベースが `/` のビルドだけが `sitemap.xml`（`languages` の各ベースの `sitemap-pages.xml` を並べる索引）と、robots.txt の `Sitemap:` 行を書く。canonical と sitemap は同じ関数（`pageUrl`）で URL を作り、食い違わない。
- サイトが robots.txt を持っていれば、`_headers` と同じく上書きせず後ろに足す（同じ内容が既にあれば足さない）。
- `url` の値が誤っているときは、`url` の欄の誤りと分かる文言で落とす（`asSiteUrl`）。
- このリポジトリの四つのサイト（plgg・plggpress・plggstrap・plgg-flow）に `url` を設定する。

## Verification

- `typecheck.ts plggpress guide plggstrap-example plgg-flow-example` が通過。plggpress のテスト 420 件、plggstrap-example のテスト 66 件が通過。`sitemap.spec.ts` を追加し、`shell.spec.ts` の canonical の検査を、ページ自身の URL（相対・絶対・末尾スラッシュ補完・404 で出さない）に改めた。
- `build-sites.sh` で四つのサイトを生成し、各サイトに `sitemap.xml`（日英の `sitemap-pages.xml` の索引）、日英の `sitemap-pages.xml`、`robots.txt` の `Sitemap:` 行が出ることを確かめた。sitemap の全 410 件（plgg 76・plggpress 26・plggstrap 174・plgg-flow 134）について、ページが存在し、その canonical が sitemap の URL と一字一句同じことを確かめた。sitemap に入らない HTML は、plgg の `/plggstrap-reference/`（埋め込みの単体アプリ）と plgg-flow の `/markdown/…`（旧 URL からの meta refresh の転送）だけ。

## Follow-ups

- **次の plggpress の公開より前に**、qmu-co-jp と handbook の `build.mjs` を直す。両サイトは plggpress の出す canonical を目印に自前の head を差し込んでいるため、404 に canonical が無くなると差し込みが働かず、404 から noindex などが落ちて `check-artifacts` が失敗する（別リポジトリの別の変更）。

- hreflang（日英の対応）は、言語ごとに別ビルドのため相手のページの有無が分からず、今回は出さない。
- hrns・workaholic・research は別リポジトリで plggpress を使う。plggpress の公開（npm）後に、それぞれ `url` を設定する。
- qmu.co.jp と handbook の独自の sitemap 生成は、plggpress のものに置き換えられる。
