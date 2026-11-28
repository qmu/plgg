# 公開 API の変更と検証

関数の隣に置いた spec が通っても、別のパッケージから新しい関数を import できるとは限りません。spec は実装を直接試せますが、利用側が読むのは公開入口とビルド済みの JavaScript・型宣言です。ここでは CLI を使う側にテストを置き、引数の扱いを確かめます。次に、実際に追加された `optionList` をソースから配布物までたどります。

## オプションの省略と値の書き忘れを区別する

出力先を指定しなければ標準出力を使います。`--out` と書いたのにファイル名が続かない場合は、利用者に訂正を求めます。`plgg-cli` で値を取るオプションを宣言し、公開されている関数だけでケースを試します。この例は `export.spec.ts` に保存して `npx plgg-test .` で実行できます。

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

`stdout` を既定にするのはこのコマンドの方針です。ファイル名を書き忘れた場合にも標準出力を選ぶと、利用者はファイルを指定したつもりなのに標準出力を探すことになります。空文字を明示した場合、パーサーはそれを値として受け取ります。空のパスが使えないなら、コマンドがファイル名を検証します。

## 追加された関数を配布物から読む

どの行を出力するかを `--ids` で指定するとします。コミット `9d5014c1` で加わった `optionList` は、一つの引数をコンマで区切り、前後の空白と空の項目を取り除きます。リポジトリで `git show 9d5014c1 -- packages/plgg-cli/src/Cli/model/Invocation.ts` を実行すると、実際の追加箇所を読めます。次を `consumer.ts` に保存して `node consumer.ts` を実行してください。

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

`packages/plgg-cli/src/Cli/model/Invocation.ts` で関数を export すると、同じディレクトリの `index.ts` がそれを再公開します。さらに `Cli/index.ts`、`src/index.ts` を通るため、この変更では公開入口に追記する必要がありませんでした。新しいファイルを作った場合は、そのファイルにも再公開の経路があるかを確認します。

Node がパッケージ名から選ぶファイルは `dist/index.es.js` です。同じファイルでもパッケージ名の後に直接パスを書くと、`package.json` の `exports` にそのパスがないため解決に失敗します。一方、ルートから新しい名前を import できない場合は、まずソースの再公開を確認します。ソースに名前があればそのパッケージをビルドし、`dist/index.es.js` の export と `dist/Cli/model/Invocation.d.ts` の宣言を照合します。`node consumer.ts` で確認できるのは実行結果です。`packages/guide` で `npm run check:examples` も実行すると、上の `ids` の代入が型検査されます。

## 挙動・型・配布物を順に確かめる

| 現象 | 調べる場所と手順 |
| --- | --- |
| 引数を省略すると結果が違う | `packages/plgg-cli` で `npm test` を実行します。タグが違うなら引数を解析する処理、タグは合っているのに出力が違うならハンドラー側の既定値を見ます。 |
| 実行できるが型が合わない | ルートで `node scripts/typecheck.ts plgg-cli` を実行します。テストの実行時には TypeScript の型は消えています。入力が未検証なら検証を足し、既に検証済みで推論だけが足りない場合はコールバックの引数型を明示します。 |
| パッケージ名から import できない | 公開入口 `src/index.ts` からの再エクスポートと `package.json` の `exports` を確認します。変更したパッケージで `npm run build` を実行し、plgg-bundle が生成した JavaScript と型宣言を使って利用側を再検査します。 |
| ローカルの spec は通るが記事の例が動かない | `packages/guide` で `npm run check:examples` を実行します。実際の原稿から抜き出した例が公開 API で型検査・実行されます。ファイル名を見出しに付けた例は同じ言語内で互いに import できます。 |

この版の plgg-foundry では、内部のテストが直接参照できる `operate` がパッケージの公開入口にはありません。この場合、ビルドを何度繰り返しても利用側からは呼べません。公開して利用するには、まずソースの公開入口を変更する必要があります。[モデルの応答と計画を実行前に検査する](/model-output/)

依存するライブラリや展示のビルドがまだなら、リポジトリのルートで `sh scripts/build.sh` を実行してから利用側を試します。たとえば本体に追加した関数を plgg-cli から使う変更では、先に plgg をビルドします。最後に `packages/guide` の `npm run build` で日英の原稿、内部リンク、生成物まで確かめます。コードの実行と型検査を分けている理由や全体の検査手順はリポジトリの規約にあります。[開発時の検査とコーディング規約](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/CLAUDE.md)
