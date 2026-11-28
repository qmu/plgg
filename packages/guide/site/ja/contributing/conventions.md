# 公開 API の変更をパッケージの利用側で確かめる

関数と同じディレクトリにあるテストでは、その関数を実装ファイルから直接読み込めます。そこでテストが通っても、別のパッケージで同じ関数を import できるとは限りません。アプリがパッケージ名で import すると、実行時にはビルド済みの JavaScript が、型検査ではパッケージに含まれる型宣言が使われます。

まずは `plgg-cli` を使うアプリにテストを書き、コマンドに渡した引数がどう扱われるかを確かめます。続いて、実際に追加された `optionList` を取り上げます。ソースのどこで関数を定義したか、その関数を配布用の JavaScript から読み込めるか、型宣言も使えるかを順に確認します。

## 出力先を指定しない場合と、`--out` の値を書き忘れた場合を区別する

例に使う `export` コマンドは、出力先を指定しなければ標準出力に書き出します。`--out` だけを書いてファイル名を忘れたときには、入力を訂正するよう利用者に伝えます。`plgg-cli` でファイル名を取るオプションを宣言し、アプリから使える公開関数だけでそれぞれの場合を試します。次のテストを `export.spec.ts` に保存し、`npx plgg-test .` を実行してください。

### `export.spec.ts`

```ts
import { getOr } from "plgg";
import {
  command,
  option,
  optionOf,
  parseOptions,
  type Invocation,
} from "plgg-cli";
import {
  all,
  check,
  errThen,
  okThen,
  test,
  toBe,
} from "plgg-test";

const spec = command("export", "Export rows", [
  option("out", "filename"),
]);
const parse = (tokens: readonly string[]) =>
  parseOptions(spec, tokens);

const destination = (inv: Invocation) =>
  getOr("stdout")(optionOf("out")(inv));

test("the output path is optional but needs a value when named", () =>
  all([
    check(
      parse([]),
      okThen((inv) =>
        toBe("stdout")(destination(inv)),
      ),
    ),
    check(
      parse(["--out", "rows.csv"]),
      okThen((inv) =>
        toBe("rows.csv")(destination(inv)),
      ),
    ),
    check(
      parse(["--out", ""]),
      okThen((inv) => toBe("")(destination(inv))),
    ),
    check(
      parse(["--out"]),
      errThen((e) =>
        toBe("MissingOptionValue")(e.__tag),
      ),
    ),
    check(
      parse(["--old"]),
      errThen((e) =>
        toBe("UnknownOption")(e.__tag),
      ),
    ),
  ]));
```

出力先を省略したときに `stdout` を使うのは、このコマンドの仕様です。ファイル名を書き忘れたときにもこの既定値を使うと、利用者がファイルに保存したかった内容が標準出力に流れてしまいます。`--out` だけなら `MissingOptionValue` を返し、知らないオプション `--old` を渡せば `UnknownOption` を返します。

`--out` に空文字を明示すると、パーサーはこれを一つの値として受け取り、そのまま空文字を返します。出力先として空のパスを許さないなら、引数を読み取ったあとでコマンドがファイル名を検証します。

## 追加した関数をビルド済みのパッケージから読み込む

出力したい行を `--ids` でまとめて指定するとします。コミット `9d5014c1` で追加された `optionList` は、一つの引数をコンマで区切って、各項目の前後の空白を除きます。空の項目は結果に含めません。リポジトリで `git show 9d5014c1 -- packages/plgg-cli/src/Cli/model/Invocation.ts` を実行すると、関数を追加したときの差分を読めます。

その関数を使う側で、`A, B,,C` から三つの ID を取り出せるか試します。次のコードを `consumer.ts` に保存し、`node consumer.ts` を実行してください。

### `consumer.ts`

```ts
import assert from "node:assert/strict";
import { command, option, optionList, parseOptions } from "plgg-cli";

const spec = command("export", "Export selected rows", [option("ids", "list")]);
const args = parseOptions(spec, ["--ids", "A, B,,C"]);
assert.ok(args.isOk());
const ids: readonly string[] = optionList("ids")(args.content);
assert.deepEqual(ids, ["A", "B", "C"]);

assert.match(import.meta.resolve("plgg-cli"), /\/dist\/index\.es\.js$/);
assert.throws(
  () => import.meta.resolve("plgg-cli/dist/index.es.js"),
  { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" },
);
```

`optionList` は `packages/plgg-cli/src/Cli/model/Invocation.ts` で定義して export しています。同じディレクトリの `index.ts` は `Invocation.ts` が公開した関数をすべて export しています。`Cli/index.ts` と `src/index.ts` も順にそれを引き継ぐので、今回は `Invocation.ts` に関数を加えるだけでアプリから使えるようになりました。新しいファイルに関数を定義した場合は、そのファイルの関数も `src/index.ts` から読み込めるかを確認します。

Node.js が `plgg-cli` というパッケージ名で読み込むファイルは `dist/index.es.js` です。ただし、同じファイルを指していても、`plgg-cli/dist/index.es.js` と直接指定すると `ERR_PACKAGE_PATH_NOT_EXPORTED` になります。このパスを `package.json` の `exports` で公開していないからです。

パッケージ名は解決できるのに新しい関数を import できないときは、まず `src/index.ts` からその名前を export しているか調べます。ソースで公開していれば、パッケージをビルドし直し、JavaScript の `dist/index.es.js` と型宣言の `dist/Cli/model/Invocation.d.ts` の両方にその関数があるかを照合します。`node consumer.ts` を実行すると、読み込んだ関数の戻り値を確認できます。さらに `packages/guide` で `npm run check:examples` を実行すれば、その値を `readonly string[]` 型の `ids` に代入できるかも型検査で確かめられます。

## CLI の引数、型検査、import のエラーを切り分ける

| 起きていること | 調べる場所と手順 |
| --- | --- |
| 引数を省略したときの結果が想定と違う | `packages/plgg-cli` で `npm test` を実行します。結果のタグが違えば引数を解析する処理を、タグが合っていて出力先だけが違えばコマンドのハンドラーで使う既定値を調べます。 |
| 実行はできるが型が合わない | リポジトリのルートで `node scripts/typecheck.ts plgg-cli` を実行します。テストの実行時には TypeScript の型が取り除かれるので、型が合っているかはこのコマンドで調べます。入力をまだ検証していなければ検証を加え、検証済みでも型を推論できない場合はコールバックの引数に型を明記します。 |
| パッケージ名から import できない | `src/index.ts` が目的の関数を export しているか、`package.json` の `exports` がどのファイルを指すかを確認します。変更したパッケージで `npm run build` を実行し、plgg-bundle が生成した JavaScript と型宣言を使ってアプリ側でもう一度試します。 |
| 関数のそばにあるテストは通るが、記事の例が動かない | `packages/guide` で `npm run check:examples` を実行します。このコマンドは原稿から例を取り出し、公開 API を使うコードとして型を検査してから実行します。見出しにファイル名がある例は、同じ言語の他の例からその名前で import できます。 |

たとえば、この版の plgg-foundry では、内部のテストから `operate` を直接呼べますが、`plgg-foundry` という名前でこの関数を import することはできません。ソースで公開していない関数は、何度ビルドしてもパッケージから読み込めないためです。利用側から呼べるようにするには、まずソースでその関数を export する必要があります。[モデルの計画を実行前に確かめる例](/model-output/)

依存先のライブラリや展示をまだビルドしていなければ、リポジトリのルートで `sh scripts/build.sh` を実行してからアプリを試します。たとえば plgg 本体に追加した関数を plgg-cli で使う場合は、先に plgg をビルドします。最後に `packages/guide` で `npm run build` を実行し、日英両方の掲載例を実行し、内部リンクを検査して、サイトを最後まで生成できるか確かめます。テストとは別に型検査をする理由や、リポジトリ全体を検査する手順は[開発時の検査とコーディング規約](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/CLAUDE.md)にあります。
