# plgg-db-migration

dbmate 互換のスキーママイグレーションツールです。1 つのマイグレーションを `up` と `down` の両方を含む単一の `.sql` ファイルで記述し、適用済みのバージョンを `schema_migrations` テーブルに記録します。外部パッケージやネイティブバインディングへの依存はありません。

```plgg-flow
node Dir at -224 -160 label "*.sql ファイル"
node Read at -224 -60 label "readMigrations"
node Db at -48 -160 label "Db + 方言"
node M at -48 -60 label "migrator"
node Led at 188 40 label "schema_migrations"
node Up at -48 40 label "migrateUp"
node Down at 188 -60 label "migrateDown"
node St at 188 130 label "status（適用済み / 未適用）"
node Irr at 188 -160 label "IrreversibleDown"
Dir -> Read
Read -> M
Db -> M
M -> Up
M -> Down
Up -> Led "バージョンを記録"
Down -> Led "バージョンを削除"
Down -> Irr "down なし"
Led -> St
```

マイグレーションファイル群と `Db` アダプターを `migrator` で 1 つにまとめます。`migrateUp` と `migrateDown` は `schema_migrations` テーブルの記録を更新し、`status` はその記録とファイル一覧を照合します。

## インストール

```sh
npm install plgg plgg-sql plgg-db-migration
```

## 使い方

### マイグレーションファイル

ファイル名は `<YYYYMMDDHHMMSS>_<名前>.sql` の形式で、`-- migrate:up` と `-- migrate:down` でセクションを区切ります。

```sql
-- migrate:up
CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE);

-- migrate:down
DROP TABLE users;
```

`down` セクションを省略したマイグレーションは不可逆として扱われます。ロールバックしようとすると `IrreversibleDown` の `Err` を返し、データベースは変更されません。トランザクション内で実行できない SQL 文には `-- migrate:up transaction:false` を指定します。

### 適用・状態確認・ロールバック

`readMigrations` でディレクトリを読み込み、`migrator` にデータベース接続と SQL 方言を渡します。以下の例では [plgg-sql](/packages/plgg-sql/) で作成した `node:sqlite` アダプターを使います。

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

`migrateUp` は未適用のマイグレーションだけを順に適用するため、2 回目の呼び出しでは何も実行されません。`migrateDown` は直近に適用した 1 件を戻し、第 2 引数にバージョンを指定するとそのバージョンまで巻き戻します。

### ファイル文字列を解析する

`parseMigration` はファイル I/O を行わない純粋関数です。マイグレーション文字列を受け取り、`Result` を返します。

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

`-- migrate:down` を省略したファイルでは `down` が `None` になり、`-- migrate:up` がないファイルは `Err` になります。

### コマンドライン

`plgg-db-migration` CLI コマンドも同梱されています。

| サブコマンド | 内容 |
| --- | --- |
| `new <name>` | `<timestamp>_<name>.sql` をテンプレート付きで作成 |
| `up` | 未適用のマイグレーションをすべて適用 |
| `down [--to <version>]` | 直近の 1 件、または指定したバージョンまでロールバック |

## 主な API

| 名前 | 説明 |
| --- | --- |
| `readMigrations(dir)` | ディレクトリ内の `.sql` ファイルを読み込み、`MigrationDir` を返す |
| `parseMigration(text)` | 1 ファイル分の文字列を `up` と `down` に解析 |
| `migrator(db, dialect, dir)` | データベース接続・方言・マイグレーション群をまとめた `Migrator` を作成 |
| `migrateUp(m)` | 未適用のマイグレーションをバージョン順に適用 |
| `migrateDown(m, to?)` | 適用済みのマイグレーションをロールバック |
| `status(m)` | 未適用（`pending`）と適用済み（`applied`）の一覧を取得 |
| `newMigration(dir, name, now)` | 新しいマイグレーションファイルを生成 |
| `sqlite` / `postgres` / `mysql` | SQL 方言定義（`mysql` は DDL をトランザクションで囲まない設定） |
| `migrateTenant(config)` | テナント別 SQLite データベースを初回アクセス時に最新バージョンまで適用（並行呼び出しも 1 回に集約） |
| `asVersion` / `versionString` | 14 桁のバージョン文字列の検証と取得 |
| `MigrationError` | 解析・順序・実行時の失敗を表すエラー型 |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。SQLite はそのまま利用でき、PostgreSQL と MySQL は呼び出し側が用意した `Db` アダプター経由で利用します。SQL 本文に `BEGIN`・`COMMIT` を自前で書く場合は、外側のトランザクションと衝突しないよう `transaction:false` を指定してください。

## 関連

- [plgg-sql](/packages/plgg-sql/)
- [plgg-cli](/packages/plgg-cli/)
