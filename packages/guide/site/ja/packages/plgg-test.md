# plgg-test

plgg で記述したコード向けの軽量テストランナーです。`*.spec.ts` を探索して実行します。マッチャー（検証条件）はアサーション（検証結果）を値として返す純粋関数であり、`expect(x).toBe(y)` のようなメソッドチェーンや失敗時の例外スローは使いません。

```plgg-flow
node Dir at -250 -172 label "src"
node Disc at -250 -92 label "*.spec.ts の探索"
node Reg at -28 -92 label "describe / test"
node Run at -28 -12 label "並行 Runner"
node Asr at 177 -12 label "Assertion"
node Cov at -28 92 label "カバレッジ"
node Rep at 177 92 label "Reporter"
node Exit at 177 172 label "終了コード"
Dir -> Disc
Disc -> Reg "登録"
Reg -> Run step
Run -> Asr "戻り値"
Run -> Cov "--coverage"
Asr -> Rep
Rep -> Exit
```

見つかったファイル内の `describe` と `test` が登録され、ランナーが並行実行します。各テストは戻り値の `Assertion` で合否を返し、レポーターが集計してプロセスの終了コードを決定します。

## インストール

```sh
npm install -D plgg-test
```

`package.json` のスクリプトに登録して使います。

```json
{
  "scripts": {
    "test": "plgg-test src",
    "test:watch": "plgg-test src --watch",
    "coverage": "plgg-test src --coverage"
  }
}
```

`plgg-test src` は `src` 配下の `*.spec.ts` をすべて実行します。TypeScript ファイルは Node.js の型ストリッピング機能で直接実行されるため、型チェック自体は行いません。型チェックには別途 `tsc --noEmit` を実行してください。

## テストを書く

テスト関数はアサーション（検証結果の `Assertion`）を返します。ランナーはその戻り値を検査して成功・失敗を判定します。`check(値, マッチャー, …)` は 1 つの値に複数のマッチャー（検証条件）を適用し、失敗した条件をすべてまとめて報告します。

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

## Result と Option を検証する

`okThen`・`errThen`・`someThen` は、バリアントの中身を取り出して次のマッチャーに渡します。`if (isOk(r))` のような分岐を書く必要がありません。`shouldBeOk()`・`shouldBeErr()` などはバリアントの種類だけを検証します。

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

## スパイとスタブ

`vi.fn` は呼び出し履歴を `mock.calls` に記録するスパイ関数を作成します。`deepEqual` は `toEqual` と同じ構造比較を行う真偽値関数です。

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

`vi.spyOn(object, key)` はオブジェクトのメソッドを差し替え、`mockRestore()` で元に戻します。`vi.stubGlobal`・`vi.stubEnv` はグローバル変数や環境変数をテスト中だけ差し替えます。

## 並行実行

1 つのファイル内のテストは既定で最大 4 件ずつ並行実行されます（並列数は環境変数 `PLGG_TEST_CONCURRENCY` で変更可能）。ファイル単位では 1 つずつ順番に実行されます。

- 前のテストの状態に依存するテストは `suite.serial(name, fn)`（または `describe.serial`）で囲みます。ブロック内のテストは登録順に直列実行されます。
- ファイル全体を直列実行するには、ファイル先頭に `// @plgg-test-concurrency 1` を記述します。
- `vi.stubGlobal` や `vi.stubEnv` を使用するファイルは自動的に直列実行されます。
- ファイル先頭に `// @plgg-test-environment dom` を記述すると DOM 環境付きで実行されます（このファイルも直列実行になります）。

## カバレッジ

`plgg-test src --coverage` はカバレッジを計測し、4 つのカバレッジ指標のいずれかがしきい値を下回ると非ゼロの終了コードで終了します。通常の `plgg-test src` ではカバレッジを計測しないため、リリース前や CI で `--coverage` を指定してください。

## 主な API

### テストの登録

| 名前 | 説明 |
| --- | --- |
| `test(name, fn)`・`it` | テストケースの登録（`fn` は `Assertion` を返す） |
| `describe(name, fn)`・`suite` | テストスイートのグループ化（`.serial` で直列実行） |
| `beforeEach(fn)`・`afterEach(fn)` | 各テストの前後フック |

### アサーションとマッチャー

| 名前 | 説明 |
| --- | --- |
| `check(value, ...matchers)` | 値にマッチャーを適用してアサーションを返す関数（失敗をすべて収集） |
| `toBe(x)`・`toEqual(x)` | 厳密等価および構造的等価のマッチャー |
| `toContain(x)`・`toHaveLength(n)` | 要素・部分文字列の包含および長さのマッチャー |
| `toBeGreaterThan(n)`・`toBeGreaterThanOrEqual(n)` | 数値の大小比較マッチャー |
| `toBeInstanceOf(C)`・`toBeUndefined()`・`toBeNull()` | インスタンスおよび `undefined` / `null` 判定マッチャー |
| `shouldBeOk()`・`shouldBeErr()`・`shouldBeSome()`・`shouldBeNone()` | `Result`・`Option` のバリアント判定マッチャー |
| `okThen(f)`・`errThen(f)`・`someThen(f)` | バリアントの中身を取り出して次のマッチャーまたは関数に渡すマッチャー |
| `not(m)`・`all(list)`・`allAsync(list)`・`andThen(a, f)` | マッチャーの反転と複数アサーションの合成 |
| `pass(x)`・`fail(detail)`・`isAssertion` | カスタムアサーションの生成と型ガード |
| `Assertion`・`Pass`・`Fail` | アサーション（検証結果）を表す型 |
| `Matcher` | マッチャー（検証条件）を表す関数型 |
| `deepEqual(a, b)` | 構造的等価を判定する関数 |

### テストダブル

| 名前 | 説明 |
| --- | --- |
| `vi.fn(impl?)` | 呼び出し履歴を記録するスパイ関数の作成 |
| `vi.spyOn(object, key)` | オブジェクトメソッドのスパイ化 |
| `vi.stubGlobal`・`vi.unstubAllGlobals` | グローバル変数のスタブと復元 |
| `vi.stubEnv`・`vi.unstubAllEnvs` | 環境変数のスタブと復元 |

## 注意

- 実験的なパッケージです。公開 API は変更されることがあります。
- 型チェックは行いません。`tsc --noEmit` を併用してください。

## 関連

- [plgg](/packages/plgg/)
- [plgg-bundle](/packages/plgg-bundle/)
