# plgg-cli

コマンドラインプログラムを構築するためのツールキットです。コマンドとオプションをデータとして宣言し、`process.argv` を解析して検証済みの `Invocation` に変換したうえで、ハンドラーが返す `Result` を標準出力・標準エラー出力・終了コードに反映します（子プロセスを起動するライブラリではありません）。

```plgg-flow
node Def at -60 -150 label "command / option"
node Argv at -236 -60 label "process.argv"
node Parse at -60 -60 label "解析と検証"
node Inv at 146 -60 label "Invocation"
node Bad at -60 120 label "引数エラー"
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

コマンド定義に照らしてコマンドライン引数を検証し、成功すれば `Invocation` がハンドラーに渡されます。ハンドラーの `Ok` は標準出力へ書き出され、引数解析の失敗やハンドラーの `Err` は標準エラー出力と非ゼロの終了コードになります。

## インストール

```sh
npm install plgg plgg-cli
```

## 使い方

### 単一コマンドのプログラム

ハンドラーは `Invocation` を受け取り、`Promise<Result<string, string>>` を返します。`Ok` の文字列は標準出力に、`Err` の文字列は標準エラー出力に出力され、終了コードが 0 以外に設定されます。`runSingleWith` は引数配列と出力先（`CliConsole`）を外部から注入できるため、テストでそのまま検証できます。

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

未定義のオプション `--nope` は `UnknownOption` として検出されます。値を取るオプションの直後に値がない場合は `MissingOptionValue` になります。本番のエントリポイントでは、`process.argv` と実際のコンソールを使う `runSingle(greet, handler)` を呼び出します。

### サブコマンドを持つプログラム

`program` で複数のコマンドをまとめ、コマンド名ごとのハンドラー辞書とともに `runWith`（本番では `runCli`）に渡します。`usage` はヘルプ文字列を生成します。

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
| `program(name, summary, commands)` | サブコマンドを持つ CLI プログラムの定義 |
| `command(name, summary, options)` | 単一コマンドの定義 |
| `option(name, valueName, description)` | 値を取るオプション（`--name value`）の定義 |
| `flag(name, description)` | 値を取らない真偽値フラグの定義 |
| `optionOf(name)` | オプション値を `Option<string>` で取得 |
| `optionList(name)` | カンマ区切り値をトリム済み配列として取得（未指定時は空配列） |
| `optionInt(name, fallback)` | オプション値を整数として検証（不正値は `Err`） |
| `hasFlag(name)` | フラグの指定有無を判定 |
| `parseOptions(command, tokens)` | 引数トークン列を解析して `Result<Invocation, CliError>` を返却 |
| `runCli` / `runWith` | サブコマンド型プログラムの実行（`runWith` は引数とコンソールを注入） |
| `runSingle` / `runSingleWith` | 単一コマンド型プログラムの実行 |
| `usage(program)` | ヘルプ（使い方）文字列の生成 |
| `CliConsole` / `nodeConsole` | コンソール出力インターフェースと Node.js 標準入出力の実装 |
| `CliError` / `formatCliError` | `UnknownOption` と `MissingOptionValue` のユニオン型と整形関数 |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。`process` オブジェクトに直接触れるのは `nodeConsole` と `readArgv` のみで、それ以外はすべて純粋関数です。実行時の依存は `plgg` のみです。

## 関連

- [plgg](/packages/plgg/)
- [plgg-db-migration](/packages/plgg-db-migration/)
