# plgg-parser

パーサーコンビネーターのライブラリです。小さなパーサーを関数合成で組み立て、設定ファイルや DSL、字句解析器を記述するときに使います。依存パッケージは `plgg` のみです。

```plgg-flow
node Small at -180 -150 label "char / digit"
node Comb at 100 -150 label "map / many / sepBy"
node Big at 100 -50 label "Parser<A, S>"
node State at -167 50 label "ParseState<S>"
node Run at 100 50 label "run"
node Ok at 100 150 label "Parsed<A, S>"
node Err at 252 50 label "InvalidError"
Small -> Comb "合成"
Comb -> Big
Big -> Run step
State -> Run "入力・位置"
Run -> Ok
Run -> Err
```

プリミティブなパーサーをコンビネーターで合成して 1 つの `Parser<A, S>` を作ります。`run` は入力文字列と現在位置を持つ `ParseState<S>` を渡し、成功時は読み取った値と進行後の状態を持つ `Parsed<A, S>`（`run` の戻り値としては値 `A`）、失敗時は位置情報付きの `InvalidError` を `Result` で返します。

## インストール

```sh
npm install plgg plgg-parser
```

## パーサーの型

パーサーの実体は純粋な関数です。

```text
Parser<A, S> = (state: ParseState<S>) => Result<Parsed<A, S>, InvalidError>
```

`ParseState<S>` は入力文字列・現在の読み取り位置・カスタム状態（`userState`）`S` を保持します。成功すると読み取った値 `A` と進んだ状態を返し、失敗すると位置情報付きの `InvalidError` を返します。

## 数値の配列を解析する

`[1, 2, 3]` のような文字列を数値の配列に変換する例です。

```ts
import assert from "node:assert/strict";
import { pipe } from "plgg";
import { between, char, digit, eof, left, many, many1, map, right, run,
  sepBy, whitespace, type Parser } from "plgg-parser";

type P<A> = Parser<A, null>;

const spaces: P<ReadonlyArray<string>> =
  many(whitespace);
const token = <A>(p: P<A>): P<A> =>
  left(p, spaces);

const digits: P<ReadonlyArray<string>> =
  many1(digit);
const number: P<number> = pipe(
  digits,
  map((ds: ReadonlyArray<string>) =>
    Number(ds.join("")),
  ),
  token,
);

const list: P<ReadonlyArray<number>> = pipe(
  number,
  sepBy(token(char(","))),
  between(token(char("[")), token(char("]"))),
);

const parseList = (src: string) =>
  run(left(right(spaces, list), eof), src, null);

assert.deepEqual(
  parseList("[1, 2, 30]").content,
  [1, 2, 30],
);
assert.deepEqual(parseList("[ ]").content, []);

const bad = parseList("[1, x]");
assert.ok(bad.isErr());
assert.match(
  bad.content.content.message,
  /at position \d+/,
);
```

`run(parser, source, userState)` は入力の先頭からパーサーを実行し、`Result<A, InvalidError>` を返します。`run` 単体では入力の末尾に未消費の文字が残っていても成功するため、入力全体を確実に消費させたい場合は `left(parser, eof)` のように `eof` をつなぎます。

## 選択と省略

`or` は候補のパーサーを左から順に試し、最初に成功したものの結果を採用します。状態はイミュータブルな値として渡されるため、失敗時は特別な指定なしで元の位置にバックトラックします。`optional` は失敗を `None` に変換して成功させます。

```ts
import assert from "node:assert/strict";
import { isSome, pipe } from "plgg";
import { literal, map, optional, or, run, type Parser } from "plgg-parser";

type P<A> = Parser<A, null>;

const word = (s: string): P<string> => literal(s);
const bool: P<boolean> = or(
  pipe(word("true"), map(() => true)),
  pipe(word("false"), map(() => false)),
);

assert.equal(run(bool, "false", null).content, false);

const notMatched = run(bool, "yes", null);
assert.ok(notMatched.isErr());
// すべての候補の失敗理由が sibling に集まる
assert.equal(
  notMatched.content.content.sibling.length,
  2,
);

const sign = optional(word("-"));
const minus = run(sign, "-1", null);
assert.ok(minus.isOk() && isSome(minus.content));
const plain = run(sign, "1", null);
assert.ok(plain.isOk() && !isSome(plain.content));
```

## カスタム状態（userState）

型パラメーター `S` には任意のカスタム状態（`userState`）を持たせることができます。直前のトークン種別を記録しておけば、JavaScript の `/` が除算か正規表現リテラルかを切り替えるような文脈依存の解析も記述できます。状態の参照には `getUserState`、更新には `setUserState(f)` を使います。

```ts
import assert from "node:assert/strict";
import { pipe } from "plgg";
import { andThen, char, getUserState, many, right, run, setUserState,
  type Parser } from "plgg-parser";

type P<A> = Parser<A, number>;

// "(" を読むたびに深さカウンターを増やす
const open: P<true> = right(
  char("("),
  setUserState((n: number) => n + 1),
);

const depth: P<number> = pipe(
  many(open),
  andThen(() => getUserState),
);

const start: number = 0;
assert.equal(run(depth, "(((", start).content, 3);
```

## 主な API

### 型と状態

| 名前 | 説明 |
| --- | --- |
| `Parser<A, S>` | パーサー関数の型 |
| `ParseState<S>`・`initState(source, userState)` | 入力・位置・カスタム状態（`userState`）を保持する型と初期化関数 |
| `Parsed<A, S>`・`parsed(value, state)` | 解析成功時の値と進行後の状態のペア |
| `parseError(message, position, sibling?)` | 位置情報を含む `InvalidError` の生成 |

### プリミティブパーサー

| 名前 | 説明 |
| --- | --- |
| `literal(s)` | 指定した文字列 `s` に一致 |
| `char(c)`・`oneOf(chars)`・`noneOf(chars)` | 指定した 1 文字（または文字集合）に一致 |
| `satisfy(label, pred)` | 述語 `pred` を満たす 1 文字に一致 |
| `anyChar`・`digit`・`letter`・`alphaNum`・`whitespace` | 文字種ごとの 1 文字パーサー |
| `eof` | 入力の終端に一致 |
| `succeed(value)`・`fail(message)` | 入力を消費せずに成功または失敗するパーサー |

### コンビネーター

| 名前 | 説明 |
| --- | --- |
| `map(f)`・`andThen(f)` | 解析結果の変換・結果に応じた次のパーサーの選択 |
| `seq(parsers)` | パーサーを順に適用し、結果の配列を返す |
| `left(a, b)`・`right(a, b)` | 両方を順に適用し、片方の結果だけを残す |
| `or(...parsers)` | 左から順に試し、最初に成功した結果を採用 |
| `optional(p)` | 成功時は `Some`、失敗時は入力を戻して `None` を返す |
| `many(p)`・`many1(p)` | 0 回以上・1 回以上の繰り返し |
| `sepBy(sep)(p)`・`sepBy1(sep)(p)` | 区切りパーサー `sep` で区切られた並び |
| `between(open, close)(p)` | 前後のパーサーで囲まれた要素 |
| `lookahead(p)`・`notFollowedBy(p)` | 入力位置を進めずに先読み検査 |
| `lazy(() => p)` | 再帰文法のための遅延パーサー |
| `getUserState`・`setUserState(f)` | カスタム状態（`userState`）の取得と更新 |
| `run(p, source, userState)` | パーサーを実行して `Result<A, InvalidError>` を返す |

## 注意

- 実験的なパッケージです。公開 API は変更されることがあります。
- `many` と `seq` は内部をループで実装しているため、長い入力でもスタックオーバーフローを起こしません。
- `many` は入力位置が進まないまま成功するパーサーを検知すると停止するため、無限ループに陥りません。

## 関連

- [plgg](/packages/plgg/)
- [plgg-test](/packages/plgg-test/)
