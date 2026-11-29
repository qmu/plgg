# データベース

| パッケージ | 役割 |
| --- | --- |
| `plgg-sql` | パラメーター付きの SQL を組み立て、結果の行をキャスターで検証します。トランザクションも扱います。 |
| `plgg-db-migration` | 単一ファイルの up/down マイグレーションと、適用済みの記録。 |

```sh
npm install plgg plgg-sql
```

## データベースをつなぐ

`plgg-sql` は特定のドライバーに依存しません。`Db` という小さなインターフェースを実装すれば、どのデータベースでも使えます。次は Node.js 組み込みの `node:sqlite` をつなぐ例です。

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

## 書き込んで読み出す

`sql` タグ付きテンプレートに埋め込んだ値は、文字列に連結されず、パラメーターとして渡されます。`query` は行の配列を、`decodeRow` は最初の行をキャスターで検証した値を返します。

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

行が無いとき、`decodeRow` は `undefined` ではなく `Err` を返します。

## トランザクション

`transaction(db, f)` は、`f` が `Ok` を返せばコミットし、`Err` を返せばロールバックします。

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

最初の呼び出しでは在庫が負になるので `Err` を返し、`UPDATE` は取り消されます。二度目は在庫が 0 になるだけなので成功します。

## 次に読む

- [サーバーとクライアント](/packages/server/)
