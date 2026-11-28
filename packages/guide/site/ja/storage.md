# SQL の書き込みをトランザクションでまとめる

座席を予約するには、申請番号を記録して残席を一つ減らします。この二つの更新を順に実行すると、番号を書き込んだ直後に満席だと分かることがあります。断った申請の番号だけが残ってしまうと、あとで空席が出ても同じ番号では申し込めません。そこで、二つの更新に同じデータベース接続を使い、一つのトランザクションにまとめます。満席なら、先に書き込んだ番号も取り消せます。

## SQLite に接続し、SQL 文に値を渡す

`plgg-sql` を使うには、アプリ側でデータベースに接続し、その接続を `Db` として渡します。ここでは Node.js の `node:sqlite` を使います。次の `sqlite.ts`、予約処理を書く `seats.ts`、結果を確かめる `check-seats.ts` を同じディレクトリに保存して、`node check-seats.ts` を実行してください。必要なパッケージは `plgg` と `plgg-sql` です。この例は Node.js 23.9.0 で動作を確認しています。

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

SQL テンプレートに値を埋め込むと、その箇所は SQL 文の中では `?` になり、値は出てきた順に `params` に入ります。`bind` は SQLite のドライバーに値を渡す直前に、`None` を SQL の `NULL` に、真偽値を整数に変換します。

申請番号はアプリで決めるので、この接続では書き込んだあとに自動採番の ID を返す必要はありません。`execScript` は受け取った SQL 文をそのまま実行します。ここではテーブルを作ったり、テスト用の残席数を設定したりするときに使います。

## 更新した行が 0 件なら予約を取り消す

残席は `seats` テーブルの一行で管理し、受け付けた申請の番号は `bookings` テーブルに記録します。`reserve` はまず申請番号を挿入し、その番号が新しければ残席を一つ減らします。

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

同じ番号をもう一度挿入すると、`ON CONFLICT(ref) DO NOTHING` によって新しい行はできません。残席が 0 の場合は、`WHERE free > 0` に当てはまる行がありません。どちらも SQL 文は正常に終了しますが、更新件数は 0 です。

`reserve` はここで番号の重複なら `Err(duplicate)`、満席なら `Err(full)` を返し、`transaction` がトランザクションを取り消します。番号が重複していれば残席を減らす処理には進みません。満席なら、たった今挿入した番号も取り消します。番号の登録と残席の更新が両方とも成功したときだけ予約を確定します。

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

最初の一席を A で予約し、同じ A での申し込みと別の番号 B での申し込みを順に試しています。二つのテーブルを読み直すと、残席は 0、記録されている番号は A だけです。一席戻せば、満席で断った番号 B でもう一度申し込めます。複数の公演を扱う場合は、予約ごとに公演 ID を記録し、残席を減らす `UPDATE` の `WHERE` 句にもその ID を指定します。

予約の一覧を読むとき、ドライバーが返す各行の型は `unknown` です。一行分の値を検証する関数を `decodeRows` に渡すと、すべての行を調べて、不正な行があればその理由をまとめて返します。該当する行が 0 件なら、空の配列を返して成功します。少なくとも一行は必要な処理には `decodeRow` が使えます。先頭の行を検証し、一行もなければエラーを返します。

このテストは一つの接続で予約を一件ずつ処理しています。同時に複数のリクエストを受け付ける場合も、各トランザクションが開始から確定または取り消しまで同じ接続を専有できるようにします。作業の途中で失敗したときは `transaction` が取り消しますが、ドライバーの `commit` や `rollback` 自体が失敗して Promise が拒否された場合は、呼び出し側でその拒否を受け取ります。

[HTTP API の予約例](/http/)では、同じ `reserve` をサーバーから呼び、`Duplicate` と `Full` を区別してクライアントに理由を返します。

## スキーマを変更したら、同じトランザクションでバージョンを記録する

`plgg-db-migration` もトランザクションを使います。まだ適用していないバージョンを順に選び、一つのバージョンの `up` 節を実行するたびに、そのバージョンを `schema_migrations` に記録します。使っているデータベースがテーブル定義を変更する SQL（DDL）の取り消しに対応し、その節でもトランザクションが有効なら、テーブルの変更と適用履歴への記録を一緒に確定できます。

たとえば三つのバージョンを順に適用し、二つ目で失敗すると、三つ目には進みません。確定した一つ目の変更は残るので、もう一度実行するときは適用履歴を読んで一つ目を飛ばします。DDL を取り消せない設定で変更が途中まで進んだ場合は、実際のテーブル定義と適用履歴を突き合わせてから再実行してください。

適用済みの変更を戻すには、そのバージョンに `down` 節が必要です。`down` 節のないバージョンを戻そうとすると、`content.kind` が `IrreversibleDown` の `MigrationError` が返ります。[スキーマの変更を実行して適用履歴を更新する実装](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-db-migration/src/domain/usecase/applyMigration.ts)
