# plgg-parser

パーサーコンビネーターのライブラリです。小さなパーサーを関数でつなぎ、設定ファイルや小さな言語、字句解析器を書くときに使います。依存は plgg だけです。

```plgg-flow
node Small at -180 -150 label "char / digit"
node Comb at 100 -150 label "map / many / sepBy"
node Big at 100 -50 label "Parser<A, S>"
node State at -167 50 label "ParseState<S>"
node Run at 100 50 label "run"
node Ok at 20 150 label "Parsed<A, S>"
node Err at 190 150 label "InvalidError"
Small -> Comb "組み合わせ"
Comb -> Big
Big -> Run step
State -> Run "入力・位置"
Run -> Ok "成功"
Run -> Err "失敗"
```

小さなパーサーをコンビネーターでつなぎ、一つの `Parser` にします。`run` は入力と位置を持つ状態を渡し、値と進んだ状態の `Parsed` か、位置付きの `InvalidError` を `Result` で返します。

## インストール

```sh
npm install plgg plgg-parser
```

## パーサーの形

パーサーはクラスではなく、ただの関数です。

```text
Parser<A, S> = (state: ParseState<S>) => Result<Parsed<A, S>, InvalidError>
```

`ParseState<S>` は入力の文字列・現在の位置・利用者の状態 `S` を持ちます。成功すると、読み取った値 `A` と進んだ後の状態を返します。失敗は位置を含んだ `InvalidError` です。例外は投げません。

## 数の配列を読む

`[1, 2, 3]` のような文字列を、数の配列に変換します。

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

`run(parser, source, userState)` はパーサーを先頭から実行し、`Result<A, InvalidError>` を返します。`run` は入力を最後まで読まなくても成功します。全体を読ませたいときは、`left(parser, eof)` のように `eof` をつなぎます。

## 選択と省略

`or` は左から順に試し、最初に成功したものを使います。失敗した位置から戻るための特別な指定はいりません。失敗した状態を持たないので、自動で戻ります。`optional` は失敗を `None` に変えます。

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
// 選択肢ごとの失敗が sibling に集まる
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

## 利用者の状態

`S` には何を入れてもかまいません。直前のトークンを覚えておくと、`/` が割り算か正規表現かのように、文脈で意味が変わる文法も書けます。`getUserState` で読み、`setUserState(f)` で更新します。

```ts
import assert from "node:assert/strict";
import { pipe } from "plgg";
import { andThen, char, getUserState, many, right, run, setUserState,
  type Parser } from "plgg-parser";

type P<A> = Parser<A, number>;

// "(" を読むたびに数を増やす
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

### 型

| 名前 | 説明 |
| --- | --- |
| `Parser<A, S>` | パーサーの関数の型 |
| `ParseState<S>`・`initState(source, userState)` | 入力・位置・利用者の状態と、その初期値 |
| `Parsed<A, S>`・`parsed(value, state)` | 成功したときの値と次の状態 |
| `parseError(message, position, sibling?)` | 位置を含んだ `InvalidError` を作る |

### 基本のパーサー

| 名前 | 説明 |
| --- | --- |
| `literal(s)` | 文字列 `s` に一致する |
| `char(c)`・`oneOf(chars)`・`noneOf(chars)` | 一文字に一致する |
| `satisfy(label, pred)` | 条件を満たす一文字に一致する |
| `anyChar`・`digit`・`letter`・`alphaNum`・`whitespace` | 文字の種類 |
| `eof` | 入力の終わりに一致する |
| `succeed(value)`・`fail(message)` | 何も読まずに成功・失敗する |

### コンビネーター

| 名前 | 説明 |
| --- | --- |
| `map(f)`・`andThen(f)` | 結果を変換する・次のパーサーを選ぶ |
| `seq(parsers)` | 順に読み、結果を配列にする |
| `left(a, b)`・`right(a, b)` | 両方読み、片方の結果だけを残す |
| `or(...parsers)` | 最初に成功したものを使う |
| `optional(p)` | 失敗を `None` にする |
| `many(p)`・`many1(p)` | 0 回以上・1 回以上繰り返す |
| `sepBy(sep)(p)`・`sepBy1(sep)(p)` | 区切り文字で区切られた並び |
| `between(open, close)(p)` | 前後を囲まれたもの |
| `lookahead(p)`・`notFollowedBy(p)` | 入力を進めずに先を調べる |
| `lazy(() => p)` | 再帰する文法のために、パーサーを後で作る |
| `getUserState`・`setUserState(f)` | 利用者の状態を読む・更新する |
| `run(p, source, userState)` | パーサーを実行する |

## 注意

- 実験的なパッケージです。API は変わることがあります。
- `many` と `seq` は内部で繰り返しを使います。長い入力でも、要素ごとに再帰はしません。
- `many` は、入力を進めずに成功するパーサーに出会うと止まります。無限に繰り返すことはありません。

## 関連

- [plgg](/packages/plgg/)
- [plgg-test](/packages/plgg-test/)
