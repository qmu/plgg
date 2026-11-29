# plgg-sql

Builds and runs parameterized SQL, and turns result rows into typed values with casters. It is not an ORM: it offers a few data-last functions that drop straight into a `proc` or `pipe` chain.

```plgg-flow
node Tpl at -210 -130 label "sql`...${v}`"
node Sql at 0 -130 label "Sql {text, params}"
node Db at 210 -130 label "Db (adapter)"
node Run at 210 -40 label "exec → changes"
node Rows at 0 -40 label "query → unknown[]"
node Dec at 0 50 label "decodeRow(s)"
node Ok at 210 50 label "Ok<T>"
node Err at 210 140 label "Err"
Tpl -> Sql "params apart"
Sql -> Db
Db -> Run
Db -> Rows
Rows -> Dec "caster"
Dec -> Ok
Dec -> Err "mismatch"
```

Values embedded in the template stay apart in the `Sql`'s `params` all the way to the `Db`. Rows come back untyped and become `Ok<T>` or `Err` only after a caster.

## Install

```sh
npm install plgg plgg-sql
```

## Usage

### Connecting a database

`plgg-sql` ships no driver. Implement the small `Db` interface and any database works. This example connects Node.js's built-in `node:sqlite`.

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

### Writing and reading

Values embedded in the `sql` tagged template are passed as bound parameters, never concatenated into the text. `query` returns the rows; `decodeRow` validates the first row with a caster and returns `Err` when there is no row.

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

### Transactions

`transaction(db, f)` commits when `f` returns `Ok` and rolls back when it returns `Err`. No exceptions are involved.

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

The first call would make the stock negative, so it returns `Err` and the `UPDATE` is undone. The second call only brings the stock to 0, so it succeeds.

## Main API

| Name | Description |
| --- | --- |
| `` sql`…` `` | Builds a parameterized `Sql`. Each `${value}` becomes a bound parameter; an embedded `Sql` is spliced in as a fragment. |
| `query(db)` | Runs a `SELECT` and returns the rows. |
| `exec(db)` | Runs `INSERT`, `UPDATE` or `DELETE` and returns an `ExecResult` (`changes`, `lastInsertId`). |
| `runScript(db)` | Runs a trusted multi-statement script. |
| `decodeRow(as)` | Validates the first row with a caster; no row is an `Err`. |
| `decodeRows(as)` | Validates every row with a caster. |
| `transaction(db, f)` | Commits when `f` yields `Ok`, rolls back on `Err`. |
| `identSql` / `asSqlIdent` | Embeds a validated identifier (a table name, for example) in SQL. |
| `createFts5Table` / `fts5Match` / `bm25Rank` | Build SQLite FTS5 full-text tables and search expressions. |
| `Db` | The driver interface (`all`, `run`, `execScript`, `begin`, `commit`, `rollback`). |
| `SqlError` | A runtime failure as a value; `toSqlError` converts a thrown error. |

## Notes

Experimental; the API may change. The only runtime dependency is `plgg`; the application supplies the driver as a `Db`.

## Related

- [plgg-db-migration](/packages/plgg-db-migration/)
- [plgg](/packages/plgg/)
