# はじめに

plgg を入れて、外から来た値を検証する小さなプログラムを書くまでの手順です。10 分ほどで終わります。

```plgg-flow
node In at -220 -120 label "unknown"
node Obj at -60 -120 label "asObj"
node Prop at 160 -120 label "forOptionProp(\"port\")"
node Port at -120 0 label "asPort = asInt → refine"
node Cfg at 180 0 label "Ok<Config>"
node Err at -120 120 label "Err<InvalidError>"
node Match at 100 120 label "matchResult"
node Out at 260 120 label "string"
In -> Obj
Obj -> Prop
Prop -> Port "port あり" step
Prop -> Cfg "省略→None"
Port -> Cfg "Some<Int>"
Port -> Err "範囲外"
Cfg -> Match "getOr(8080)"
Err -> Match
Match -> Out
```

図はこのページで作る `describe` の流れです。`port` が無ければ `None` のまま成功し、あれば `asPort` で検証します。最後に `matchResult` が成功と失敗を一つの文字列にします。

## 必要な環境

- Node.js 22 以上（ESM で読み込みます）
- TypeScript 5 以上。`strict` を有効にしてください。`noUncheckedIndexedAccess` と `exactOptionalPropertyTypes` も有効にすることを勧めます。

## インストール

```sh
npm install plgg
```

plgg は他のパッケージに依存しません。ブラウザーでも Node.js でも、Cloudflare Workers でも動きます。

## 最初のプログラム

設定ファイルから読んだ値を検証して、ポート番号を取り出します。値が無ければ既定値を使い、値が不正なら理由を表示します。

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
| `refine` | 条件を満たさない値を失敗にする |
| `chainResult` | 前の処理が成功したときだけ次の処理を行う |
| `asObj`・`forOptionProp` | オブジェクトとして検証し、省略できるプロパティを `Option` にする |
| `cast` | 検証の関数を順に適用する |
| `matchResult` | 成功と失敗の両方を扱って、一つの値にする |
| `getOr` | `Option` が空なら既定値を使う |

どの関数も `pipe` の中で使えるように、設定を先に受け取り、データを最後に受け取ります。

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

`noUncheckedIndexedAccess` を有効にすると、配列の要素を読むたびに `undefined` の可能性が型に現れます。plgg では、その値を `fromNullable` で `Option` に変えてから扱います。

## Zod・fp-ts・Effect との違い

| | plgg | Zod / Valibot | fp-ts | Effect |
| --- | --- | --- | --- | --- |
| 入力の検証 | キャスター関数を合成する | スキーマを宣言する | io-ts など別パッケージ | Schema |
| 失敗の表現 | `Result` | 例外または `safeParse` の結果 | `Either` | `Effect` の失敗チャネル |
| 値の欠け | `Option` | `undefined` | `Option` | `Option` |
| 実行モデル | ふつうの関数と `Promise` | ふつうの関数 | 関数と `Task` | 専用のランタイム |
| 範囲 | 基盤から HTTP・SQL・画面まで | 検証のみ | 関数型の基盤 | 基盤とランタイム一式 |

検証だけが必要なら Zod や Valibot の方が手軽です。plgg は、検証した値を `Result` のままサーバー、データベース、画面まで運び、どこでも同じ型と関数で書きたいときに向いています。

## 次に読む

- [型を先に定義する](/concepts/types/)
- [Option と Result](/concepts/option-result/)
- [pipe・cast・proc](/concepts/composition/)
