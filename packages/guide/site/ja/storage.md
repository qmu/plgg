# SQL の書き込みとトランザクション

二つの更新を順に実行すると、一つ目だけが成功することがあります。たとえば申請番号を記録してから残席を一つ減らす処理で、すでに満席だったらどうでしょうか。受け付けなかった申請の番号が残ると、後で空席が出ても同じ番号で申し込めません。二つの更新を同じ接続のトランザクションに入れ、満席も取り消しの理由にします。

## 接続とパラメーターを用意する

`plgg-sql` ではアプリが `Db` を用意します。ここでは Node.js の `node:sqlite` を使います。以降の二つのファイルと確認用のコードを同じディレクトリに置きます。Node.js 23.9.0 で動作を確認しています。必要なパッケージは `plgg` と `plgg-sql` です。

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

SQL テンプレートに値を埋めると、文中には `?` が置かれ、値は順に `params` に入ります。`bind` はドライバーに渡す直前に `None` を SQL の NULL に、真偽値を整数に直します。このアダプターは申請番号をアプリで決めるため、自動採番の ID を返しません。`execScript` は文をそのまま実行するので、ここでは表の作成と初期データだけに使います。

## 更新できた件数で受け付けを判定する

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

この例の残席表には一行だけあります。同じ番号の挿入と、満席のときの更新は、どちらも SQL としては正常に終了して更新件数が 0 になります。この時点で `Err` に変えると、`transaction` は取り消しを実行します。番号の重複なら残席に触れず、満席なら直前の挿入も消えます。両方通ったときだけ確定します。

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
connection.close();
```

`B` が残っていないことは別の SELECT で確認できます。実際の読み取り処理では、ドライバーから戻る各行は `unknown` です。`decodeRows` に行のキャスターを渡すと全行を検査し、不正な行があればまとめて返します。ゼロ件は空の配列として成功します。一行必須なら `decodeRow` が先頭の行を検証し、ゼロ件を失敗にできます。

この試験は一つの接続を順に使います。複数のリクエストを同時に受けるアプリでは、開始から確定・取り消しが終わるまで同じ接続を一つの処理が使えるようにします。なお `transaction` は作業中の失敗を取り消しますが、ドライバーの `commit` や `rollback` 自体が拒否されたときは、その拒否が呼び出し側に届きます。

## スキーマを更新する場合

`plgg-db-migration` もこの仕組みを使います。未適用の版を順に選び、一つの版の up 節を実行してから `schema_migrations` にその版を記録します。DDL をトランザクションで扱える方言で、その節がトランザクションを有効にしていれば、表の変更と台帳への記録を一緒に確定できます。三つの版のうち二つ目で失敗すると、処理はそこで止まり、確定済みの一つ目は残ります。再実行時は台帳を読み、適用済みの版を飛ばします。DDL を取り消せない設定で途中まで進んだ場合は、再実行の前に実際の表と台帳を突き合わせます。down 節がない版の取り消しは `IrreversibleDown` になります。[移行処理と台帳の更新](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-db-migration/src/domain/usecase/applyMigration.ts)
