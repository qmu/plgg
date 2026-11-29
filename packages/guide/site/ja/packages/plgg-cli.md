# plgg-cli

コマンドラインのプログラムを作るためのツールキットです。コマンドとオプションを値として定義し、`process.argv` を解析して検証済みの `Invocation` にし、ハンドラーが返す `Result` を標準出力・標準エラー出力・終了コードに変えます。外部のプログラムを起動する機能ではありません。

```plgg-flow
node Def at -60 -150 label "command / option"
node Argv at -236 -60 label "process.argv"
node Parse at -60 -60 label "解析と検証"
node Inv at 146 -60 label "Invocation"
node Bad at -60 120 label "使い方の誤り"
node Hd at 146 30 label "ハンドラー"
node Out at 292 30 label "stdout"
node Err at 146 120 label "stderr と終了コード"
Def -> Parse
Argv -> Parse
Parse -> Inv
Parse -> Bad "失敗"
Inv -> Hd
Hd -> Out "Ok"
Hd -> Err
Bad -> Err
```

定義した値に照らして引数を解析し、通れば `Invocation` がハンドラーに渡ります。ハンドラーの `Ok` は標準出力へ出ます。`Err` と解析の失敗は、標準エラー出力と 0 以外の終了コードになります。

## インストール

```sh
npm install plgg plgg-cli
```

## 使い方

### コマンドを 1 つだけ持つプログラム

ハンドラーは `Invocation` を受け取り、`Promise<Result<string, string>>` を返します。`Ok` の文字列は標準出力に、`Err` の文字列は標準エラー出力に出て、終了コードは 0 以外になります。`runSingleWith` は引数と出力先を差し替えられるので、テストに使えます。

```ts
import assert from "node:assert/strict";
import { getOr, ok, pipe } from "plgg";
import { command, flag, hasFlag, option, optionOf, runSingleWith,
  type Invocation } from "plgg-cli";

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

宣言していない `--nope` は `UnknownOption` になり、プログラムは失敗します。値を取るオプションの後に値が無いときは `MissingOptionValue` です。実際のプログラムでは `runSingle(greet, handler)` を呼びます。`process.argv` を読み、本物のコンソールに出力します。

### サブコマンドを持つプログラム

`program` で複数のコマンドをまとめ、名前ごとのハンドラーと一緒に `runWith`（実際のプログラムでは `runCli`）へ渡します。`usage` は使い方の説明文を作ります。

```ts
import assert from "node:assert/strict";
import { err, ok } from "plgg";
import { command, option, optionInt, program, runWith, usage,
  type Invocation } from "plgg-cli";

const app = program("calc", "a tiny calculator", [
  command("double", "double a number", [
    option("n", "int", "the number"),
  ]),
]);

const double = async (inv: Invocation) => {
  const n = optionInt("n", 0)(inv);
  return n.isOk()
    ? ok(String(n.content * 2))
    : err(n.content);
};

const out: string[] = [];
const fakeConsole = {
  out: (m: string) => out.push(m),
  err: (m: string) => out.push("ERR " + m),
  fail: () => out.push("EXIT 1"),
};

await runWith(app, { double }, ["double", "--n", "21"], fakeConsole);
assert.equal(out[0], "42");
assert.match(usage(app), /double/);
```

## 主な API

| 名前 | 説明 |
| --- | --- |
| `program(name, summary, commands)` | 複数のコマンドを持つプログラムを定義します。 |
| `command(name, summary, options)` | コマンドを 1 つ定義します。 |
| `option(name, valueName, description)` | 値を取るオプション（`--name value`）を定義します。 |
| `flag(name, description)` | 値を取らない真偽のフラグを定義します。 |
| `optionOf(name)` | オプションの値を `Option` で取り出します。 |
| `optionList(name)` | カンマ区切りの値を、空白を除いた配列にします。指定が無ければ空の配列です。 |
| `optionInt(name, fallback)` | オプションを整数として読みます。失敗は `Err` です。 |
| `hasFlag(name)` | フラグが指定されたかを返します。 |
| `parseOptions(command, tokens)` | 引数を解析して `Result<Invocation, CliError>` を返します。 |
| `runCli` / `runWith` | プログラムを実行します。`runWith` は引数と出力先を受け取ります。 |
| `runSingle` / `runSingleWith` | コマンドが 1 つだけのプログラムを実行します。 |
| `usage(program)` | 使い方の説明文を作ります。 |
| `CliConsole` / `nodeConsole` | 出力先のインターフェースと、Node.js の実装。 |
| `CliError` | `UnknownOption` と `MissingOptionValue` の和。`formatCliError` で文字列にします。 |

## 注意

実験的なパッケージです。`process` に触れるのは `nodeConsole` と `readArgv` だけで、それ以外は純粋な関数です。実行時の依存は `plgg` だけです。

## 関連

- [plgg](/packages/plgg/)
- [plgg-db-migration](/packages/plgg-db-migration/)
