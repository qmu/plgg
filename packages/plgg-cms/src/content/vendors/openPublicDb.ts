import { DatabaseSync } from "node:sqlite";
import {
  ok,
  err,
  matchOption,
  type Result,
} from "plgg";
import type { Sql } from "plgg-sql";
export type Reader = Readonly<{
  all: (
    statement: Sql,
  ) => readonly Record<string, unknown>[];
  close: () => void;
}>;
export const openPublicDb = (
  file: string,
): Result<Reader, string> => {
  try {
    const db = new DatabaseSync(file, {
      readOnly: true,
    });
    const all = (statement: Sql) =>
      db.prepare(statement.content.text).all(
        ...statement.content.params.map(
          matchOption(
            () => null,
            (v) =>
              typeof v === "boolean"
                ? Number(v)
                : v,
          ),
        ),
      );
    return ok({ all, close: () => db.close() });
  } catch {
    return err(
      "Cannot open public index read-only",
    );
  }
};
