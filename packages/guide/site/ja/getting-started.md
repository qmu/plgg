# はじめに

plgg をインストールし、外部からの入力を検証する小さなプログラムを書くまでの手順です。10 分ほどで完了します。

```plgg-flow
node In at -260 -165 label "unknown"
node Obj at -100 -165 label "asObj"
node Prop at -100 -55 label "forOptionProp(\"port\")"
node Port at -100 55 label "asPort = asInt → refine"
node Cfg at 190 -55 label "Ok<Config>"
node Err at -100 170 label "Err<InvalidError>"
node Match at 190 55 label "matchResult"
node Out at 190 170 label "string"
In -> Obj
Obj -> Prop
Prop -> Port "port あり" step
Prop -> Cfg "省略 → None"
Port -> Cfg
Port -> Err "範囲外"
Cfg -> Match "getOr(8080)"
Err -> Match
Match -> Out
```

このページで作る `describe` 関数の流れです。`port` が省略されていれば `None` のまま成功し、指定されていれば `asPort` で範囲を検証します。最後に `matchResult` で成功と失敗の両方を 1 つの文字列にまとめます。

## 必要な環境

- Node.js 22 以上（ESM で読み込みます）
- TypeScript 5 以上。`strict` を有効にしてください。`noUncheckedIndexedAccess` と `exactOptionalPropertyTypes` の有効化も推奨します。

## インストール

```sh
npm install plgg
```

plgg は外部パッケージに依存しません。ブラウザー、Node.js、Cloudflare Workers のいずれでも動作します。

## 最初のプログラム

設定オブジェクトを検証してポート番号を取り出します。値が省略されていれば既定値を使い、不正な値であればエラーの理由を返します。

```ts
import assert from "node:assert/strict";
import { asInt, asObj, cast, forOptionProp, getOr, matchResult, pipe,
  refine, chainResult, type Int, type InvalidError, type Obj,
  type Option, type Result } from "plgg";

type Config = Obj<{ port: Option<Int> }>;

const asPort = (v: unknown) =>
  pipe(
    asInt(v),
    chainResult(
      refine(
        (n: Int) =>
          n > 0 && n < 65536,
        "port must be between 1 and 65535",
      ),
    ),
  );

const asConfig = (
  v: unknown,
): Result<Config, InvalidError> =>
  cast(v, asObj, forOptionProp("port", asPort));

const describe = (v: unknown): string =>
  pipe(
    asConfig(v),
    matchResult(
      (e: InvalidError): string =>
        "invalid config: " + e.content.message,
      (c: Config): string =>
        "listening on " +
        pipe(c.port, getOr(8080)),
    ),
  );

assert.equal(describe({}), "listening on 8080");
assert.match(
  describe({ port: 70000 }),
  /invalid config/,
);
```

このプログラムで使った関数は次のとおりです。

| 関数 | 役割 |
| --- | --- |
| `asInt` | `unknown` を整数として検証し、`Result<Int, InvalidError>` を返す |
| `refine` | 条件を満たさない値を `Err` にする |
| `chainResult` | 前の処理が成功したときだけ次の処理を実行する |
| `asObj`・`forOptionProp` | オブジェクトとして検証し、省略可能なプロパティを `Option` に変換する |
| `cast` | キャスター（検証関数）を順に適用する |
| `matchResult` | 成功と失敗の両方を処理して 1 つの値にまとめる |
| `getOr` | `Option` に値がないとき既定値を取り出す |

どの関数も `pipe` で合成できるよう、設定を先に受け取り、データを最後に受け取ります。

## TypeScript の設定

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "target": "ES2023"
  }
}
```

`noUncheckedIndexedAccess` を有効にすると、配列やレコードの要素を参照するたびに `undefined` の可能性が型に現れます。plgg では、その値を `fromNullable` で `Option` に変換してから扱います。

## Zod・fp-ts・Effect との違い

| 項目 | plgg | Zod / Valibot | fp-ts | Effect |
| --- | --- | --- | --- | --- |
| 入力の検証 | キャスター関数の合成 | スキーマ宣言 | io-ts などの別パッケージ | Schema |
| 失敗の表現 | `Result` | 例外または `safeParse` の戻り値 | `Either` | `Effect` の失敗チャネル |
| 値の不在 | `Option` | `undefined` | `Option` | `Option` |
| 実行モデル | 通常の関数と `Promise` | 通常の関数 | 関数と `Task` | 専用ランタイム |
| 対象範囲 | 基盤から HTTP・SQL・UI まで | 検証のみ | 関数型の基盤 | 基盤とランタイム一式 |

入力の検証だけが必要であれば、Zod や Valibot の方が手軽です。plgg は、検証済みの値を `Result` のままサーバー、データベース、UI まで受け渡し、アプリケーション全体を同じ型と関数で統一して記述したい場合に向いています。

## 次に読む

- [型を先に定義する](/concepts/types/)
- [Option と Result](/concepts/option-result/)
- [pipe・cast・proc](/concepts/composition/)
