---
layout: home
hero:
  name: plgg
  tagline: TypeScript で、失敗と値の欠けを型として扱う。
  text: 外から来た値は unknown のまま受け取り、検証して型を付けます。失敗は例外ではなく Result、値が無いことは null ではなく Option で返します。as も any も使いません。
  install: npm install plgg
primary: {label: はじめる, link: /getting-started/}
secondary: {label: GitHub, link: "https://github.com/qmu/plgg"}
---

> plgg は実験段階のソフトウェアです。私たち自身のプロジェクトのために作っており、公開 API は予告なく変わることがあります。

## 一目でわかる plgg

JSON を受け取り、検証し、型の付いた値か、どこが悪いかの一覧を返します。

```ts
import assert from "node:assert/strict";
import { asNum, asObj, asStr, cast, chainResult,
  decodeJson, forProp, isErr, pipe } from "plgg";
import type { InvalidError, Num, Obj, Result,
  Str } from "plgg";

type User = Obj<{ name: Str; age: Num }>;

const asUser = (v: unknown): Result<User, InvalidError> =>
  cast(v, asObj, forProp("name", asStr), forProp("age", asNum));

const readUser = (body: string) =>
  pipe(decodeJson(body), chainResult(asUser));

const good = readUser('{"name":"Ada","age":36}');
assert.ok(good.isOk());
assert.equal(good.content.name.content, "Ada");

const bad = readUser('{"name":"","age":"36"}');
assert.ok(isErr(bad));
```

`readUser` は例外を投げません。戻り値の型 `Result<User, InvalidError>` を見れば、成功と失敗の両方を扱わなければならないことがわかります。

```plgg-flow
node Body at -220 -120 label "body: string"
node Dec at -220 -40 label "decodeJson"
node Cast at -220 40 label "asUser"
node Err at 46 -40 label "Err<InvalidError>"
node Ok at 46 40 label "Ok<User>"
node Caller at 230 0 label "呼び出し側"
Body -> Dec
Dec -> Cast
Dec -> Err "JSON でない"
Cast -> Ok "全項目が通る"
Cast -> Err
Ok -> Caller
Err -> Caller
```
図は上の `readUser` の流れです。左の列を上から下へ、文字列は `decodeJson` で `unknown` になり、`asUser` が型を付けます。どこで失敗しても右の `Err<InvalidError>` に集まり、例外は飛びません。右端の呼び出し側が両方を扱います。
図は上の `readUser` の流れです。文字列は `decodeJson` で `unknown` になり、`asUser` が型を付けます。どこで失敗しても `Err<InvalidError>` に集まり、例外は飛びません。

## 特徴

**検証が型になる。** `asStr` や `asNum` のような *キャスター* は `unknown` を受け取り、`Result` を返します。成功した値には `Str` などの名前の付いた型が付くので、検証を通っていない文字列と取り違えません。

**失敗も欠けも値で返す。** `Result<T, E>` と `Option<T>` を使えば、関数の型に「失敗しうる」「無いことがある」が書かれます。`try`/`catch` と `null` チェックを、呼び出し側で忘れることがありません。

**関数をつなぐだけ。** クラスもメソッドチェーンもありません。データと、データを最後に受け取る関数だけで書き、`pipe`・`cast`・`proc` でつなぎます。

**分岐の漏れをコンパイラが見つける。** タグ付きの値を `match` で分岐すると、扱っていないケースは型エラーになります。

**同じ考え方で Web アプリケーションまで。** HTTP サーバー、HTTP クライアント、SQL、ブラウザーの画面、静的サイト生成、CLI、テストランナーまで、すべて同じ型と関数の上に作ったパッケージがあります。

## パッケージ

| 用途 | パッケージ |
| --- | --- |
| 基盤 | [plgg](/packages/plgg/) |
| サーバーとクライアント | [plgg-server](/packages/plgg-server/)・[plgg-router](/packages/plgg-router/)・[plgg-http](/packages/plgg-http/)・[plgg-fetch](/packages/plgg-fetch/) |
| データベース | [plgg-sql](/packages/plgg-sql/)・[plgg-db-migration](/packages/plgg-db-migration/) |
| 画面 | [plgg-view](/packages/plgg-view/)・[plggmatic](/packages/plggmatic/)・[plgg-flow](/packages/plgg-flow/) |
| 文書とサイト | [plggpress](/packages/plggpress/)・[plgg-md](/packages/plgg-md/)・[plgg-highlight](/packages/plgg-highlight/)・[plgg-cms](/packages/plgg-cms/) |
| 開発ツール | [plgg-cli](/packages/plgg-cli/)・[plgg-test](/packages/plgg-test/)・[plgg-bundle](/packages/plgg-bundle/)・[plgg-parser](/packages/plgg-parser/) |
| AI | [plgg-mcp](/packages/plgg-mcp/)・[plgg-foundry](/packages/plgg-foundry/)・[plgg-token-metering](/packages/plgg-token-metering/) |

すべての一覧は[パッケージ](/packages/)にあります。

## 次に読む

- [はじめに](/getting-started/)：インストールして、最初のプログラムを動かします。
- [型を先に定義する](/concepts/types/)：plgg の書き方の中心になる考え方です。
- [他のライブラリとの違い](/getting-started/#zod・fp-ts・effect-との違い)：Zod、fp-ts、Effect と比べます。
