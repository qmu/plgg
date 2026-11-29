# 開発ツール

| パッケージ | 役割 |
| --- | --- |
| `plgg-cli` | コマンドラインのプログラムを作ります。コマンドとオプションの定義、引数の解析、`Result` から終了コードへの変換。 |
| `plgg-test` | 小さなテストランナー。`*.spec.ts` を見つけて実行し、ブラウザーの DOM を使うテストにも対応します。 |
| `plgg-bundle` | ライブラリのビルドツール。ESM と CommonJS の両方と、ファイルごとの型宣言を出力します。新しい依存は増やしません。 |
| `plgg-parser` | パーサーコンビネーター。パーサーは `Result` を返す関数で、`pipe` と `flow` でつなぎます。 |

## plgg-cli

```sh
npm install plgg plgg-cli
```

コマンドの名前と、受け付けるオプションを値として定義します。ハンドラーは解析済みの引数を受け取り、`Promise<Result<string, string>>` を返します。`Ok` の文字列は標準出力に、`Err` の文字列は標準エラー出力に出て、終了コードは 0 以外になります。

```ts
import assert from "node:assert/strict";
import { getOr, ok, pipe } from "plgg";
import {
  command,
  flag,
  hasFlag,
  option,
  optionOf,
  runSingleWith,
  type Invocation,
} from "plgg-cli";

const greet = command("greet", "Print a greeting", [
  option("name", "text", "who to greet"),
  flag("loud", "shout"),
]);

const handler = async (inv: Invocation) => {
  const name = pipe(inv, optionOf("name"), getOr("world"));
  const line = `hello, ${name}`;
  return ok(hasFlag("loud")(inv) ? line.toUpperCase() : line);
};

const out: string[] = [];
const fakeConsole = {
  out: (m: string) => out.push(m),
  err: (m: string) => out.push("ERR " + m),
  fail: () => out.push("EXIT 1"),
};

await runSingleWith(greet, handler, ["--name", "Ada"], fakeConsole);
await runSingleWith(greet, handler, ["--loud"], fakeConsole);
await runSingleWith(greet, handler, ["--nope"], fakeConsole);

assert.equal(out[0], "hello, Ada");
assert.equal(out[1], "HELLO, WORLD");
assert.match(out[2] ?? "", /^ERR greet:/);
assert.equal(out[3], "EXIT 1");
```

実際のプログラムでは、`runSingleWith` の代わりに `runSingle(greet, handler)` を呼びます。`process.argv` を読み、本物のコンソールに出力します。コマンドが複数あるときは `program` と `runCli` を使います。

## plgg-test

```sh
npm install -D plgg-test
npx plgg-test src
```

`test` でテストを定義し、`check` と照合関数で値を確かめます。`Result` には `okThen`・`errThen` を使います。

```ts
import { asInt } from "plgg";
import { check, errThen, okThen, test, toBe } from "plgg-test";

test("asInt accepts an integer", () =>
  check(asInt(3), okThen((n) => check(n, toBe(3)))),
);

test("asInt rejects a fraction", () =>
  check(asInt(1.5), errThen(() => check(true, toBe(true)))),
);
```

ファイルの先頭に `// @plgg-test-environment dom` と書くと、そのファイルのテストは DOM のある環境で実行されます。`vi.fn`・`vi.spyOn`・`vi.stubGlobal` も使えます。

## plgg-bundle

```sh
npm install -D plgg-bundle
npx plgg-bundle
```

`bundle.config.ts` に入口と出力先を書きます。`dev` の設定を加えると、ファイルを監視して再ビルドし、ブラウザーを自動で再読み込みする開発サーバーになります。

## plgg-parser

パーサーは `ParseState<S>` を受け取り、`Result<Parsed<A, S>, InvalidError>` を返す関数です。`S` は利用者が自由に使える状態です。文字列や正規表現の小さなパーサーを、並び・選択・繰り返しの関数でつないで大きなパーサーにします。plgg-highlight の TypeScript の字句解析も、このパッケージで書いています。

## 次に読む

- [開発に参加する](/contributing/)
