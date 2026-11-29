# plgg-db-migration

dbmate-style schema migrations. Each migration is one `.sql` file holding both `up` and `down`, and applied versions are recorded in a `schema_migrations` table. No external dependencies, no native binding.

```plgg-flow
node Dir at -180 -150 label "*.sql files"
node Read at -180 -60 label "readMigrations"
node Db at 210 -150 label "Db + dialect"
node M at 210 -60 label "migrator"
node Led at 210 118 label "schema_migrations"
node Up at 210 28 label "migrateUp"
node Down at -40 118 label "migrateDown"
node St at 210 216 label "status: applied/pending"
node Irr at -40 216 label "IrreversibleDown"
Dir -> Read
Read -> M "Migration[]"
Db -> M
M -> Up
M -> Down
Up -> Led "record"
Down -> Led "remove"
Down -> Irr "no down"
Led -> St
```

Files and the database meet in one `migrator`. Applying and rolling back both rewrite the `schema_migrations` ledger, and `status` compares that ledger with the files.

## Install

```sh
npm install plgg plgg-sql plgg-db-migration
```

## Usage

### Migration files

Name files `<YYYYMMDDHHMMSS>_<name>.sql` and separate the sections with `-- migrate:up` and `-- migrate:down`.

```sql
-- migrate:up
CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE);

-- migrate:down
DROP TABLE users;
```

A migration without a `down` section is irreversible: rolling it back fails with `IrreversibleDown` and leaves the database unchanged. For statements that cannot run inside a transaction, write `-- migrate:up transaction:false`.

### Apply, inspect, roll back

`readMigrations` reads a directory, and `migrator` bundles it with a database and a dialect. The `Db` here is the `node:sqlite` adapter from [plgg-sql](/packages/plgg-sql/).

```ts
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { migrateDown, migrateUp, migrator, readMigrations, sqlite,
  status, versionString } from "plgg-db-migration";
import { connect } from "./plgg-sql-sqlite.ts";

const dir = await mkdtemp(join(tmpdir(), "migrations-"));
await writeFile(
  join(dir, "20260101000000_create_users.sql"),
  [
    "-- migrate:up",
    "CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT);",
    "",
    "-- migrate:down",
    "DROP TABLE users;",
  ].join("\n"),
);

const migrations = await readMigrations(dir);
assert.ok(migrations.isOk());

const m = migrator(
  connect(new DatabaseSync(":memory:")),
  sqlite,
  migrations.content,
);

const up = await migrateUp(m);
assert.ok(up.isOk());
assert.deepEqual(up.content.map(versionString), [
  "20260101000000",
]);

const again = await migrateUp(m);
assert.ok(again.isOk());
assert.equal(again.content.length, 0);

const st = await status(m);
assert.ok(st.isOk());
assert.equal(st.content.pending.length, 0);
assert.equal(st.content.applied.length, 1);

const down = await migrateDown(m);
assert.ok(down.isOk());
assert.equal(down.content.length, 1);
```

`migrateUp` applies only pending migrations, so the second run does nothing. `migrateDown` rolls back the last applied migration; pass a version as the second argument to roll back down to it.

### Parsing a file

`parseMigration` is a pure function that reads no files. It takes the text and returns a `Result`.

```ts
import assert from "node:assert/strict";
import { isSome } from "plgg";
import { parseMigration } from "plgg-db-migration";

const parsed = parseMigration(
  "-- migrate:up\nCREATE TABLE t (id INTEGER);\n",
);
assert.ok(parsed.isOk());
assert.equal(isSome(parsed.content.down), false);

assert.ok(parseMigration("CREATE TABLE t (id INTEGER);").isErr());
```

A file without a down section gets `down: None`. A file without `-- migrate:up` is an `Err`.

### Command line

The package also ships a `plgg-db-migration` command.

| Command | Effect |
| --- | --- |
| `new <name>` | Creates `<timestamp>_<name>.sql` with the up/down skeleton. |
| `up` | Applies every pending migration. |
| `down [--to <version>]` | Rolls back the last migration, or down to the given version. |

## Main API

| Name | Description |
| --- | --- |
| `readMigrations(dir)` | Reads the `.sql` files in a directory into a `MigrationDir`. |
| `parseMigration(text)` | Splits one file's text into up and down. |
| `migrator(db, dialect, dir)` | Bundles a database, dialect and migrations into a `Migrator`. |
| `migrateUp(m)` | Applies pending migrations in order. |
| `migrateDown(m, to?)` | Rolls back applied migrations. |
| `status(m)` | Returns the `pending` and `applied` lists. |
| `newMigration(dir, name, now)` | Creates a new migration file. |
| `sqlite` / `postgres` / `mysql` | Dialects. MySQL is treated as unable to wrap DDL in a transaction. |
| `migrateTenant(config)` | Brings a tenant's SQLite database to head on first access, exactly once even under concurrent calls. |
| `asVersion` / `versionString` | Validate and unwrap a 14-digit version. |
| `MigrationError` | Parse, ordering and apply failures as values. |

## Notes

Experimental. SQLite works out of the box; PostgreSQL and MySQL go through an application-supplied `Db` adapter. A body that contains its own `BEGIN`/`COMMIT` must set `transaction:false`, or it conflicts with the outer transaction.

## Related

- [plgg-sql](/packages/plgg-sql/)
- [plgg-cli](/packages/plgg-cli/)
