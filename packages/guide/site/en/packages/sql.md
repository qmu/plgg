# Databases

| Package | Role |
| --- | --- |
| `plgg-sql` | Builds parameterized SQL, validates result rows with casters, and runs transactions. |
| `plgg-db-migration` | Single-file up/down migrations and a ledger of what was applied. |

```sh
npm install plgg plgg-sql
```

## Connecting a database

`plgg-sql` does not depend on any driver. Implement the small `Db` interface and any database works. Here is Node.js's built-in `node:sqlite`.

### `sqlite.ts`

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

## Writing and reading

Values embedded in the `sql` tagged template are passed as parameters, never concatenated into the text. `query` returns the rows; `decodeRow` returns the first row validated by a caster.

```ts
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  asInt,
  asObj,
  asSoftStr,
  cast,
  forProp,
  proc,
} from "plgg";
import { decodeRow, exec, query, sql } from "plgg-sql";
import { connect } from "./sqlite.ts";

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

const none = await proc(
  sql`SELECT id, title FROM books WHERE id = ${2}`,
  query(db),
  decodeRow(asBook),
);
assert.ok(none.isErr());
```

When there is no row, `decodeRow` returns an `Err`, not `undefined`.

## Transactions

`transaction(db, f)` commits when `f` returns `Ok` and rolls back when it returns `Err`.

```ts
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  asInt,
  asObj,
  cast,
  err,
  forProp,
  ok,
  proc,
  type Int,
  type Obj,
} from "plgg";
import {
  decodeRow,
  exec,
  query,
  sql,
  transaction,
} from "plgg-sql";
import { connect } from "./sqlite.ts";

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

The first call would leave negative stock, so it returns an `Err` and the `UPDATE` is undone. The second only brings the stock to 0, so it succeeds.

## Next

- [Server and client](/packages/server/)
