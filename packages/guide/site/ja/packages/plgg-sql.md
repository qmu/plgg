# plgg-sql

パラメーター付き SQL を組み立てて実行し、取得した行をキャスターで型付きの値に変換するパッケージです。`proc` や `pipe` のステップとしてそのまま合成できるデータラストの関数を提供します。

```plgg-flow
node Tpl at -220 -150 label "sql`...${v}`"
node Sql at -220 -50 label "Sql {text, params}"
node Db at 0 -50 label "Db（アダプター）"
node Run at 0 -150 label "exec → changes"
node Rows at 0 50 label "query → unknown[]"
node Dec at 0 150 label "decodeRow(s)"
node Ok at 200 150 label "Ok<T>"
node Err at -212 150 label "Err"
Tpl -> Sql "値を分離"
Sql -> Db
Db -> Run
Db -> Rows
Rows -> Dec "キャスター"
Dec -> Ok
Dec -> Err "不一致・0 件"
```

テンプレートリテラルに埋め込んだ値は SQL 文字列と連結されず、`Sql` の `params` に分離されたまま `Db` アダプターに渡されます。取得した行は `unknown` の配列として返り、キャスターを通過して初めて `Ok<T>` または `Err` になります。

## インストール

```sh
npm install plgg plgg-sql
```

## 使い方

### データベースを接続する

`plgg-sql` 自体は特定のデータベースドライバーを同梱しません。`Db` インターフェースを実装すれば任意のデータベースを利用できます。以下は Node.js 組み込みの `node:sqlite` を接続するアダプターの例です。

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

### 書き込みと読み出し

`sql` タグ付きテンプレートに埋め込んだ値はバインドパラメーターとして安全に渡されます。`query` は行の配列を返し、`decodeRow` は先頭の 1 行をキャスターで検証します。該当する行がない場合は `Err` になります。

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

`transaction(db, f)` は、`f` が `Ok` を返せばコミットし、`Err` を返せば自動でロールバックします。ロールバックのために例外を投げる必要はありません。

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

1 回目の呼び出しは在庫数が負になるため `Err` を返して `UPDATE` が取り消されます。2 回目は在庫数が 0 になるためコミットされます。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `` sql`…` `` | パラメーター付きの `Sql` を作成（`${値}` はバインド変数、`Sql` の埋め込みは SQL 断片として連結） |
| `query(db)` | `SELECT` を実行して行の配列を返す |
| `exec(db)` | `INSERT`・`UPDATE`・`DELETE` を実行し、`ExecResult`（`changes`・`lastInsertId`）を返す |
| `runScript(db)` | 複数の SQL 文からなる信頼済みスクリプトを実行 |
| `decodeRow(as)` | 先頭の 1 行をキャスターで検証（0 件のときは `Err`） |
| `decodeRows(as)` | すべての行をキャスターで検証 |
| `transaction(db, f)` | `f` の戻り値が `Ok` ならコミット、`Err` ならロールバック |
| `identSql` / `asSqlIdent` | 検証済みの SQL 識別子（テーブル名・列名など）の埋め込み |
| `createFts5Table` / `fts5Match` / `bm25Rank` | SQLite FTS5 の全文検索テーブル作成と検索クエリ構築 |
| `Db` | ドライバー接続用インターフェース（`all`・`run`・`execScript`・`begin`・`commit`・`rollback`） |
| `SqlError` / `toSqlError` | SQL 実行エラーを表す型と例外からの変換関数 |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。実行時の依存は `plgg` のみで、データベースドライバーは呼び出し側が `Db` として用意します。

## 関連

- [plgg-db-migration](/packages/plgg-db-migration/)
- [plgg](/packages/plgg/)
