import { test, check, toBe } from "plgg-test";
import { isErr } from "plgg";
import { sql } from "plgg-sql";
import { openPublicDb } from "plgg-cms/content/vendors/openPublicDb";
test("read-only SQLite binds SQL values", () => {
  const db = openPublicDb(":memory:");
  if (isErr(db))
    return check(db.content, toBe(""));
  try {
    return check(
      db.content.all(
        sql`SELECT ${"value"} value`,
      )[0]?.value,
      toBe("value"),
    );
  } finally {
    db.content.close();
  }
});
