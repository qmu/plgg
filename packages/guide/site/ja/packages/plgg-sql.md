# plgg-sql

パラメーター付きの SQL を組み立てて実行し、結果の行をキャスターで型付きの値に変えるパッケージです。ORM ではありません。`proc` や `pipe` の一段としてそのまま使える、データラストの関数を少しだけ提供します。

```plgg-flow
node Tpl at -220 -150 label "sql`...${v}`"
node Sql at -220 -50 label "Sql {text, params}"
node Db at 0 -50 label "Db (アダプター)"
node Run at 0 -150 label "exec → changes"
node Rows at 0 50 label "query → unknown[]"
node Dec at 0 150 label "decodeRow(s)"
node Ok at 200 150 label "Ok<T>"
node Err at -212 150 label "Err"
Tpl -> Sql "値は分離"
Sql -> Db
Db -> Run
Db -> Rows
Rows -> Dec "キャスター"
Dec -> Ok
Dec -> Err "不一致・空"
```

テンプレートに埋めた値は `Sql` の `params` に分かれたまま `Db` に届きます。読み出した行は型の無い値で、キャスターを通って初めて `Ok<T>` か `Err` になります。

## インストール

```sh
npm install plgg plgg-sql
```

## 使い方

### データベースをつなぐ

`plgg-sql` はドライバーを持ちません。`Db` という小さなインターフェースを実装すれば、どのデータベースでも使えます。次は Node.js 組み込みの `node:sqlite` をつなぐ例です。

### `plgg-sql-sqlite.ts`

```ts
import { DatabaseSync } from "node:sqlite";
import { matchOption, none } from "plgg";
import type { Db, Sql, SqlValue } from "plgg-sql";

const bind = (s: Sql) =>
  s.content.params.map(
    matchOption(
      () => null,
      (v: SqlValue) =>
        typeof v === "boolean" ? Number(v) : v,
    ),
  );

export const connect = (conn: DatabaseSync): Db => ({
  all: async (s) =>
    conn.prepare(s.content.text).all(...bind(s)),
  run: async (s) => ({
    changes: Number(
      conn.prepare(s.content.text).run(...bind(s)).changes,
    ),
    lastInsertId: none(),
  }),
  execScript: async (s) => conn.exec(s),
  begin: async () => conn.exec("BEGIN"),
  commit: async () => conn.exec("COMMIT"),
  rollback: async () => conn.exec("ROLLBACK"),
});
```

### 書き込んで読み出す

`sql` タグ付きテンプレートに埋め込んだ値は、文字列に連結されず、パラメーターとして渡されます。`query` は行の配列を返し、`decodeRow` は最初の行をキャスターで検証します。行が無いときは `Err` になります。

```ts
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { asInt, asObj, asSoftStr, cast, forProp, proc } from "plgg";
import { decodeRow, decodeRows, exec, query, sql } from "plgg-sql";
import { connect } from "./plgg-sql-sqlite.ts";

const db = connect(new DatabaseSync(":memory:"));
await db.execScript(
  "CREATE TABLE books (id INTEGER, title TEXT)",
);

const asBook = (v: unknown) =>
  cast(
    v,
    asObj,
    forProp("id", asInt),
    forProp("title", asSoftStr),
  );

const title = "Robert'); DROP TABLE books;--";
const book = await proc(
  sql`INSERT INTO books VALUES (${1}, ${title})`,
  exec(db),
  () => query(db)(sql`SELECT id, title FROM books WHERE id = ${1}`),
  decodeRow(asBook),
);
assert.ok(book.isOk());
assert.equal(book.content.title, title);

const missing = await proc(
  sql`SELECT id, title FROM books WHERE id = ${2}`,
  query(db),
  decodeRow(asBook),
);
assert.ok(missing.isErr());

const all = await proc(
  sql`SELECT id, title FROM books`,
  query(db),
  decodeRows(asBook),
);
assert.ok(all.isOk());
assert.equal(all.content.length, 1);
```

### トランザクション

`transaction(db, f)` は、`f` が `Ok` を返せばコミットし、`Err` を返せばロールバックします。例外は使いません。

```ts
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { asInt, asObj, cast, err, forProp, ok, proc, type Int, type Obj
} from "plgg";
import { decodeRow, exec, query, sql, transaction } from "plgg-sql";
import { connect } from "./plgg-sql-sqlite.ts";

const db = connect(new DatabaseSync(":memory:"));
await db.execScript(
  "CREATE TABLE stock (n INTEGER); INSERT INTO stock VALUES (1);",
);

const take = transaction(db, (count: number) =>
  proc(
    sql`UPDATE stock SET n = n - ${count}`,
    exec(db),
    () => query(db)(sql`SELECT n FROM stock`),
    decodeRow((v: unknown) =>
      cast(v, asObj, forProp("n", asInt)),
    ),
    (left: Obj<{ n: Int }>) =>
      left.n >= 0
        ? ok(count)
        : err(new Error("out of stock")),
  ),
);

assert.ok((await take(5)).isErr());
assert.ok((await take(1)).isOk());
```

最初の呼び出しは在庫が負になるので `Err` を返し、`UPDATE` は取り消されます。二度目は在庫が 0 になるだけなので成功します。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `` sql`…` `` | パラメーター付きの `Sql` を作ります。`${値}` はバインド変数になり、`Sql` を埋め込むと断片として連結されます。 |
| `query(db)` | `SELECT` を実行し、行の配列を返します。 |
| `exec(db)` | `INSERT`・`UPDATE`・`DELETE` を実行し、`ExecResult`（`changes`・`lastInsertId`）を返します。 |
| `runScript(db)` | 複数の文からなる、信頼できるスクリプトを実行します。 |
| `decodeRow(as)` | 最初の行をキャスターで検証します。行が無ければ `Err` です。 |
| `decodeRows(as)` | すべての行をキャスターで検証します。 |
| `transaction(db, f)` | `f` の結果が `Ok` ならコミット、`Err` ならロールバックします。 |
| `identSql` / `asSqlIdent` | 検証済みの識別子（テーブル名など）を SQL に埋め込みます。 |
| `createFts5Table` / `fts5Match` / `bm25Rank` | SQLite FTS5 の全文検索テーブルと検索式を組み立てます。 |
| `Db` | ドライバーをつなぐためのインターフェース（`all`・`run`・`execScript`・`begin`・`commit`・`rollback`）。 |
| `SqlError` | 実行時の失敗を表す値。`toSqlError` で例外から変換します。 |

## 注意

実験的なパッケージです。API は今後変わることがあります。実行時の依存は `plgg` だけで、ドライバーは利用者が `Db` として用意します。

## 関連

- [plgg-db-migration](/packages/plgg-db-migration/)
- [plgg](/packages/plgg/)
