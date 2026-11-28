# SQL writes and transactions

Two successful statements are needed to accept a seat reservation. First record its reference, then decrement the available seats. If the last seat has gone, leaving the first write in place would prevent the customer from using that reference when a seat opens up. Put both writes in one transaction on the same connection, and represent a full session as a reason to roll back.

## Supply the connection and bind parameters

An application supplies a `Db` to `plgg-sql`. This adapter uses Node's `node:sqlite`. Save the verification code as `check-seats.ts` beside the two named files and run `node check-seats.ts` with `plgg` and `plgg-sql` installed. The examples run on Node.js 23.9.0.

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

export const connect = (
  conn: DatabaseSync,
): Db => ({
  all: async (s) =>
    conn.prepare(s.content.text).all(...bind(s)),
  run: async (s) => ({
    changes: Number(
      conn.prepare(s.content.text).run(...bind(s))
        .changes,
    ),
    lastInsertId: none(),
  }),
  execScript: async (s) => conn.exec(s),
  begin: async () => conn.exec("BEGIN"),
  commit: async () => conn.exec("COMMIT"),
  rollback: async () => conn.exec("ROLLBACK"),
});
```

A value interpolated into the SQL template contributes a `?` to the statement and a binding to `params`. Immediately before calling the driver, `bind` turns `None` into SQL NULL and booleans into integers. This adapter omits the generated ID because the application supplies its own references. Reserve `execScript`, which executes literal SQL, for the schema and seed data here.

## Interpret the number of changed rows

### `seats.ts`

```ts
import {
  box,
  err,
  ok,
  proc,
  type Str,
} from "plgg";
import {
  exec,
  sql,
  transaction,
  type Db,
} from "plgg-sql";

export const initSeats = (db: Db) =>
  db.execScript(`
    CREATE TABLE seats (free INTEGER NOT NULL);
    INSERT INTO seats VALUES (1);
    CREATE TABLE bookings (ref TEXT PRIMARY KEY);
  `);

const full = box("Full")("No seats left");
const duplicate = box("Duplicate")(
  "Reference in use",
);

export const reserve = (db: Db) =>
  transaction(db, (ref: Str) =>
    proc(
      sql`INSERT INTO bookings VALUES (${ref.content})
          ON CONFLICT(ref) DO NOTHING`,
      exec(db),
      (added) =>
        added.changes === 1
          ? ok(ref)
          : err(duplicate),
      () =>
        exec(db)(sql`
        UPDATE seats SET free = free - 1 WHERE free > 0
      `),
      (updated) =>
        updated.changes === 1
          ? ok(ref)
          : err(full),
    ),
  );
```

This example has exactly one row of seat inventory. A duplicate insert and an update against a full session can both complete successfully *as SQL* with zero rows changed. Returning `Err` at that point makes `transaction` roll back. A duplicate leaves inventory alone. A full session also undoes the preceding insert. Only a successful pair of writes commits.

### `check-seats.ts`

```ts
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  asObj,
  asStr,
  cast,
  forProp,
  proc,
} from "plgg";
import { decodeRows, query, sql } from "plgg-sql";
import { connect } from "./sqlite.ts";
import { initSeats, reserve } from "./seats.ts";

const connection = new DatabaseSync(":memory:");
const db = connect(connection);
await initSeats(db);
const book = (key: string) =>
  proc(key, asStr, reserve(db));

assert.equal((await book("A")).__tag, "Ok");
assert.equal(
  (await book("A")).content.__tag,
  "Duplicate",
);
assert.equal(
  (await book("B")).content.__tag,
  "Full",
);

const inventory = connection.prepare("SELECT free FROM seats").get();
assert.equal(inventory?.free, 0);

const refs = await proc(
  sql`SELECT ref FROM bookings`,
  query(db),
  decodeRows((row: unknown) =>
    cast(row, asObj, forProp("ref", asStr)),
  ),
);
assert.ok(refs.isOk());
assert.deepEqual(
  refs.content.map((r) => r.ref.content),
  ["A"],
);
await db.execScript("UPDATE seats SET free = 1");
assert.equal((await book("B")).__tag, "Ok");
connection.close();
```

Reading both tables back gives zero free seats and only booking A. Restore one seat and B can use the same reference again. To handle several events, store the event ID on each booking and include it in the WHERE clause that decrements inventory. In application reads, driver rows have type `unknown`. Give `decodeRows` a row validator to check every row and collect failures. Zero rows succeed with an empty array. If at least one row is required, `decodeRow` checks the first and fails on an empty result.

The test uses one connection sequentially. A concurrent server needs exclusive use of the transaction's connection from begin through commit or rollback. If the driver's commit or rollback itself rejects, that rejection reaches the caller of `transaction`.

The [HTTP API](/http/) uses the same reservation function and maps `Duplicate` and `Full` to responses.

## Record the version with the schema change

`plgg-db-migration` selects pending versions in order, runs the up section of each migration, then records the version in `schema_migrations`. When the dialect supports transactional DDL and the section enables transactions, the schema change and its ledger entry commit together.

If the second of three migrations fails, the third does not run and the first stays applied. Running again skips recorded versions. If DDL could only partially apply, inspect both the actual schema and the ledger before retrying. Attempting to revert a version with no down section returns a `MigrationError` whose `content.kind` is `IrreversibleDown`. [Migration execution and ledger updates](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-db-migration/src/domain/usecase/applyMigration.ts)
