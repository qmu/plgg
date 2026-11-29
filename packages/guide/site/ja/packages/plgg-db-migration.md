# plgg-db-migration

dbmate と同じ形式のスキーママイグレーションです。1 つのマイグレーションを、up と down を両方含む 1 つの `.sql` ファイルに書き、適用済みのバージョンを `schema_migrations` テーブルに記録します。外部の依存もネイティブのバインディングもありません。

```plgg-flow
node Dir at -180 -150 label "*.sql ファイル"
node Read at -180 -60 label "readMigrations"
node Db at 210 -150 label "Db + 方言"
node M at 210 -60 label "migrator"
node Led at 210 118 label "schema_migrations"
node Up at 210 28 label "migrateUp"
node Down at -40 118 label "migrateDown"
node St at 210 216 label "status 適用済み/未適用"
node Irr at -40 216 label "IrreversibleDown"
Dir -> Read
Read -> M "Migration[]"
Db -> M
M -> Up
M -> Down
Up -> Led "版を記録"
Down -> Led "版を消す"
Down -> Irr "down 無し"
Led -> St
```

ファイルとデータベースは `migrator` で一つにまとまります。適用と巻き戻しはどちらも `schema_migrations` の記録を書き換え、`status` はその記録とファイルを比べます。

## インストール

```sh
npm install plgg plgg-sql plgg-db-migration
```

## 使い方

### マイグレーションファイル

ファイル名は `<YYYYMMDDHHMMSS>_<名前>.sql` です。`-- migrate:up` と `-- migrate:down` で区切ります。

```sql
-- migrate:up
CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE);

-- migrate:down
DROP TABLE users;
```

down を省いたマイグレーションは元に戻せません。ロールバックしようとすると `IrreversibleDown` で失敗し、データベースは変わりません。トランザクションの中で実行できない文には、`-- migrate:up transaction:false` のように指定します。

### 適用して、状態を見て、戻す

`readMigrations` でディレクトリを読み、`migrator` にデータベースと方言をまとめます。`Db` には [plgg-sql](/packages/plgg-sql/) の `node:sqlite` アダプターを使います。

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

`migrateUp` は未適用のものだけを適用するので、二度目は何もしません。`migrateDown` は最後に適用した 1 件を戻します。第 2 引数にバージョンを渡すと、そのバージョンまで戻します。

### ファイルを解析する

`parseMigration` はファイルを読まない純粋な関数です。文字列を受け取り、`Result` を返します。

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

down の無いファイルは `down` が `None` になります。`-- migrate:up` が無いファイルは `Err` です。

### コマンドライン

`plgg-db-migration` コマンドも付いています。

| コマンド | 内容 |
| --- | --- |
| `new <name>` | `<timestamp>_<name>.sql` を雛形付きで作ります。 |
| `up` | 未適用のマイグレーションをすべて適用します。 |
| `down [--to <version>]` | 最後の 1 件、または指定したバージョンまで戻します。 |

## 主な API

| 名前 | 説明 |
| --- | --- |
| `readMigrations(dir)` | ディレクトリから `.sql` ファイルを読み、`MigrationDir` を返します。 |
| `parseMigration(text)` | 1 ファイル分の文字列を up・down に分けます。 |
| `migrator(db, dialect, dir)` | データベース・方言・マイグレーションをまとめた `Migrator` を作ります。 |
| `migrateUp(m)` | 未適用のマイグレーションを順に適用します。 |
| `migrateDown(m, to?)` | 適用済みのマイグレーションを戻します。 |
| `status(m)` | 未適用（`pending`）と適用済み（`applied`）の一覧を返します。 |
| `newMigration(dir, name, now)` | 新しいマイグレーションファイルを作ります。 |
| `sqlite` / `postgres` / `mysql` | 方言。MySQL は DDL をトランザクションで包めない扱いです。 |
| `migrateTenant(config)` | テナントごとの SQLite データベースを、初めて使うときに最新まで上げます。同時に呼ばれても一度だけ実行します。 |
| `asVersion` / `versionString` | 14 桁のバージョンの検証と取り出し。 |
| `MigrationError` | 解析・順序・適用の失敗を表す値。 |

## 注意

実験的なパッケージです。SQLite はそのまま動きます。PostgreSQL と MySQL は、利用者が用意した `Db` アダプターを通して使います。本文に `BEGIN`・`COMMIT` を書くときは `transaction:false` を指定してください。外側のトランザクションとぶつかります。

## 関連

- [plgg-sql](/packages/plgg-sql/)
- [plgg-cli](/packages/plgg-cli/)
