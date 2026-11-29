# plgg-test

plgg で書いたコードのための、小さなテストランナーです。`*.spec.ts` を見つけて実行します。照合は `Result` を返す関数で書き、`expect(x).toBe(y)` のような連鎖や、失敗時の例外は使いません。

```plgg-flow
node Dir at -240 -150 label "src"
node Disc at -80 -150 label "*.spec.ts の発見"
node Reg at 182 -150 label "describe / test"
node Run at 182 -50 label "並行の Runner"
node Asr at 182 50 label "Assertion"
node Cov at -80 -50 label "カバレッジ"
node Rep at 60 150 label "Reporter"
node Exit at 212 150 label "終了コード"
Dir -> Disc
Disc -> Reg "登録"
Reg -> Run step
Run -> Asr "戻り値"
Run -> Cov "--coverage"
Asr -> Rep
Rep -> Exit
```

見つけたファイルの `describe` と `test` が登録され、Runner が並行に実行します。テストは例外ではなく戻り値の `Assertion` で結果を伝え、Reporter がそれを集めて終了コードを決めます。

## インストール

```sh
npm install -D plgg-test
```

`package.json` のスクリプトに書きます。

```json
{
  "scripts": {
    "test": "plgg-test src",
    "test:watch": "plgg-test src --watch",
    "coverage": "plgg-test src --coverage"
  }
}
```

`plgg-test src` は `src` の下の `*.spec.ts` をすべて実行します。TypeScript は Node の型の除去機能でそのまま実行するので、型検査はしません。型検査は `tsc --noEmit` で別に行います。

## テストを書く

テストの本体は、照合の結果（`Assertion`）を返します。ランナーはその戻り値を読んで、成功か失敗かを決めます。`check(値, 照合, …)` は一つの値に複数の照合をかけ、失敗をすべて報告します。

```ts
import { asInt } from "plgg";
import { check, describe, test, toBe, toContain, toHaveLength
} from "plgg-test";

const words = (s: string) =>
  s.split(" ").filter((w) => w !== "");

describe("words", () => {
  test("splits on spaces", () =>
    check(
      words("plgg test  runner"),
      toHaveLength(3),
      toContain("test"),
    ));

  test("returns nothing for blank input", () =>
    check(words("   "), toHaveLength(0)));
});

test("asInt keeps an integer", () =>
  check(asInt(7).content, toBe(7)));
```

## Result と Option を確かめる

`okThen`・`errThen`・`someThen` は、中身を取り出して次の照合に渡します。`if (isOk(r))` のような分岐を書かずに済みます。`shouldBeOk()`・`shouldBeErr()` などは、どちらであるかだけを確かめます。

```ts
import { asInt, fromNullable, ok } from "plgg";
import { check, errThen, okThen, shouldBeErr, shouldBeNone, someThen,
  test, toBe, toContain, toEqual } from "plgg-test";

test("asInt accepts 42", () =>
  check(asInt(42), okThen(toBe(42))));

test("asInt rejects a fraction", () =>
  check(
    asInt(1.5),
    errThen((e) =>
      check(e.content.message, toContain("integer")),
    ),
  ));

test("a nested Ok", () =>
  check(ok({ id: 1 }), okThen(toEqual({ id: 1 }))));

test("Option from a Map", () => {
  const m = new Map([["a", 1]]);
  return check(
    fromNullable(m.get("a")),
    someThen(toBe(1)),
  );
});

test("a missing key is None", () =>
  check(
    fromNullable(new Map().get("x")),
    shouldBeNone(),
  ));

test("bad input is an Err", () =>
  check(asInt("x"), shouldBeErr()));
```

## スパイ

`vi.fn` は呼び出しを記録する関数を作ります。記録は `mock.calls` にあります。`deepEqual` は `toEqual` と同じ比較の関数です。

```ts
import { all, check, deepEqual, test, toBe, vi } from "plgg-test";

const notifyAll = (
  names: ReadonlyArray<string>,
  send: (to: string) => unknown,
) => names.forEach((n) => send(n));

test("sends to everyone", () => {
  const send = vi.fn();
  notifyAll(["ada", "alan"], send);
  return all([
    check(send.mock.calls.length, toBe(2)),
    check(
      send.mock.calls.some((c) =>
        deepEqual(c, ["alan"]),
      ),
      toBe(true),
    ),
  ]);
});
```

`vi.spyOn(object, key)` はオブジェクトのメソッドを差し替え、`mockRestore()` で元に戻します。`vi.stubGlobal`・`vi.stubEnv` はグローバル変数と環境変数を差し替えます。

## 並行実行

一つのファイルの中のテストは、既定で 4 つずつ並行に実行します。数は環境変数 `PLGG_TEST_CONCURRENCY` で変えられます。ファイルは一つずつ順に実行します。

- 前のテストが残した状態に頼るテストは、`suite.serial(name, fn)`（別名 `describe.serial`）の中に置きます。中のテストは登録順に一つずつ実行されます。
- ファイル全体を順に実行するには、先頭に `// @plgg-test-concurrency 1` と書きます。
- `vi.stubGlobal`・`vi.stubEnv` を使うファイルは、自動で順に実行されます。
- 先頭に `// @plgg-test-environment dom` と書くと、DOM のある環境で実行します。このファイルも順に実行されます。

## カバレッジ

`plgg-test src --coverage` はカバレッジを集め、四つの指標がしきい値を下回ると 0 以外の終了コードで終わります。ふだんの `plgg-test src` はカバレッジを集めません。リリース前や CI では `--coverage` を実行してください。

## 主な API

### テストの登録

| 名前 | 説明 |
| --- | --- |
| `test(name, fn)`・`it` | テストを登録する。`fn` は `Assertion` を返す |
| `describe(name, fn)`・`suite` | テストをまとめる。`.serial` で順に実行する |
| `beforeEach(fn)`・`afterEach(fn)` | 各テストの前後に実行する |

### 照合

| 名前 | 説明 |
| --- | --- |
| `check(value, ...matchers)` | 値に照合をかけ、失敗をすべて集める |
| `toBe(x)`・`toEqual(x)` | 同一である・構造が等しい |
| `toContain(x)`・`toHaveLength(n)` | 含む・長さが `n` |
| `toBeGreaterThan(n)`・`toBeGreaterThanOrEqual(n)` | 大小を比べる |
| `toBeInstanceOf(C)`・`toBeUndefined()`・`toBeNull()` | 型や値を調べる |
| `shouldBeOk()`・`shouldBeErr()`・`shouldBeSome()`・`shouldBeNone()` | `Result`・`Option` のどちらかを確かめる |
| `okThen(f)`・`errThen(f)`・`someThen(f)` | 中身を取り出して次の照合に渡す |
| `not(m)`・`all(list)`・`allAsync(list)`・`andThen(a, f)` | 照合を組み合わせる |
| `pass(x)`・`fail(detail)`・`isAssertion` | 自分で照合を作る |
| `Assertion`・`Matcher`・`Pass`・`Fail` | 照合の型 |
| `deepEqual(a, b)` | 構造の比較 |

### テストダブル

| 名前 | 説明 |
| --- | --- |
| `vi.fn(impl?)` | 呼び出しを記録する関数 |
| `vi.spyOn(object, key)` | メソッドを記録する関数に差し替える |
| `vi.stubGlobal`・`vi.unstubAllGlobals` | グローバル変数を差し替える・戻す |
| `vi.stubEnv`・`vi.unstubAllEnvs` | 環境変数を差し替える・戻す |

## 注意

- 実験的なパッケージです。API は変わることがあります。
- 型検査はしません。`tsc --noEmit` を別に実行してください。

## 関連

- [plgg](/packages/plgg/)
- [plgg-bundle](/packages/plgg-bundle/)
