# plgg

plgg は TypeScript の関数型ツールキットです。外部からの入力は `unknown` のまま受け取り、検証を通して型を付けます。失敗は `Result` で、値の不在は `Option` で表します。

```sh
npm install plgg
```

まずは[はじめに](/getting-started/)から読み始められます。

> plgg は実験段階のソフトウェアです。自社プロジェクト向けに開発しており、公開 API は予告なく変更されることがあります。

## 例

JSON 文字列を受け取って検証し、型付きの値またはエラー内容の一覧を返します。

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

`readUser` の戻り値の型 `Result<User, InvalidError>` により、呼び出し側で成功と失敗の両方を扱うことが型で保証されます。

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
Cast -> Ok "全項目が有効"
Cast -> Err
Ok -> Caller
Err -> Caller
```

`readUser` のデータの流れです。文字列を `decodeJson` で `unknown` に変換し、`asUser` で検証して型を付けます。どの段階で失敗しても例外は投げられず `Err<InvalidError>` に集約され、呼び出し側が `Ok` と `Err` の両方を受け取ります。

## 特徴

**検証が型になる。** `asStr` や `asNum` のような *キャスター（検証関数）* は `unknown` を受け取り、`Result` を返します。検証を通過した値には `Str` などの名前付きの型が付くため、未検証の文字列と取り違えることがありません。

**失敗や値の不在も値として返す。** `Result<T, E>` と `Option<T>` を使うことで、「失敗しうること」「値がない場合があること」が関数の型に現れます。呼び出し側で `try`/`catch` や `null` チェックを忘れることがありません。

**関数をつなぐだけ。** クラスもメソッドチェーンも使いません。純粋なデータと、データを最後に受け取る関数だけで記述し、`pipe`・`cast`・`proc` で合成します。

**分岐の漏れをコンパイラが検出する。** タグ付きの値を `match` で分岐すると、未処理のケースはコンパイル時に型エラーになります。

**同じ設計で Web アプリケーションまで構築できる。** HTTP サーバー、HTTP クライアント、SQL、ブラウザー UI、静的サイト生成、CLI、テストランナーまで、すべて同じ型と関数の上に構築されたパッケージ群を提供しています。

## パッケージ

| 用途 | パッケージ |
| --- | --- |
| 基盤 | [plgg](/packages/plgg/) |
| サーバーとクライアント | [plgg-http](/packages/plgg-http/)・[plgg-server](/packages/plgg-server/)・[plgg-router](/packages/plgg-router/)・[plgg-fetch](/packages/plgg-fetch/)・[plgg-auth](/packages/plgg-auth/) |
| データベース | [plgg-sql](/packages/plgg-sql/)・[plgg-db-migration](/packages/plgg-db-migration/) |
| UI と描画 | [plgg-view](/packages/plgg-view/)・[plggmatic](/packages/plggmatic/)・[plgg-flow](/packages/plgg-flow/)・[plgg-board](/packages/plgg-board/) |
| 文書とサイト | [plggpress](/packages/plggpress/)・[plgg-md](/packages/plgg-md/)・[plgg-highlight](/packages/plgg-highlight/)・[plgg-cms](/packages/plgg-cms/) |
| 開発ツール | [plgg-cli](/packages/plgg-cli/)・[plgg-test](/packages/plgg-test/)・[plgg-bundle](/packages/plgg-bundle/)・[plgg-parser](/packages/plgg-parser/) |
| AI | [plgg-kit](/packages/plgg-kit/)・[plgg-mcp](/packages/plgg-mcp/)・[plgg-foundry](/packages/plgg-foundry/)・[plgg-token-metering](/packages/plgg-token-metering/) |
| 中間表現 | [plgg-ir-syntax](/packages/plgg-ir-syntax/)・[plgg-ir-language](/packages/plgg-ir-language/)・[plgg-ir-diagram](/packages/plgg-ir-diagram/)・[plgg-ir-manifest](/packages/plgg-ir-manifest/)・[plgg-ir-thesis](/packages/plgg-ir-thesis/)・[plgg-ir-thesis-proof](/packages/plgg-ir-thesis-proof/) |

各パッケージの概要と依存関係は[パッケージ一覧](/packages/)を参照してください。

## 次に読む

- [はじめに](/getting-started/)：インストールして最初のプログラムを動かします。
- [型を先に定義する](/concepts/types/)：plgg の設計の中心となる考え方です。
- [Zod・fp-ts・Effect との違い](/getting-started/#zod・fp-ts・effect-との違い)：代表的な検証・関数型ライブラリと比較します。
