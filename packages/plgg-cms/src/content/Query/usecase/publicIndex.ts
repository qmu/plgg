import {
  match,
  ok,
  err,
  type Result,
  pipe,
  fromNullable,
  matchOption,
  isSome,
  chainResult,
  mapResult,
  isErr,
  none,
  type Option,
} from "plgg";
import { sql } from "plgg-sql";
import { article } from "plgg-cms/content/Schema/publicTools";
import {
  missMessage,
  resolvePath,
} from "plgg-cms/content/Query/usecase/articleMiss";
import {
  Search,
  Article,
  Collections,
  argumentsOf,
  type PublicCall as Call,
} from "plgg-cms/content/Query/usecase/publicCall";
import {
  openPublicDb,
  type Reader,
} from "plgg-cms/content/vendors/openPublicDb";

const decode = (row: Record<string, unknown>) => {
  const headings: unknown =
    typeof row.headings === "string"
      ? JSON.parse(row.headings)
      : [];
  return { ...row, headings };
};
const run = (
  reader: Reader,
  call: Call,
): Result<unknown, string> =>
  match(call)(
    [
      Collections.pattern(),
      (): Result<unknown, string> =>
        ok({
          collections: [
            { name: "docs", schema: article },
          ],
        }),
    ],
    [
      Article.pattern(),
      ({ content }): Result<unknown, string> => {
        const read = (path: string) =>
          fromNullable(
            reader.all(
              sql`SELECT collection,path,lang,url,title,description,headings,body FROM articles WHERE collection=${content.collection} AND path=${path} AND length(body) BETWEEN 1 AND 131072`,
            )[0],
          );
        const exact = read(content.path);
        if (isSome(exact))
          return ok(decode(exact.content));
        const pool = reader
          .all(
            sql`SELECT path,title FROM articles WHERE collection=${content.collection} AND length(body) BETWEEN 1 AND 131072`,
          )
          .map((r) => ({
            path: String(r.path),
            title: String(r.title),
          }));
        return pipe(
          fromNullable(
            resolvePath(content.path, pool),
          ),
          matchOption<
            { path: string; title: string },
            Option<Record<string, unknown>>
          >(
            () => none(),
            (hit) => read(hit.path),
          ),
          matchOption<
            Record<string, unknown>,
            Result<unknown, string>
          >(
            () =>
              err(
                missMessage(content.path, pool),
              ),
            (row) => ok(decode(row)),
          ),
        );
      },
    ],
    [
      Search.pattern(),
      ({ content }): Result<unknown, string> => {
        const fields = sql`a.collection,a.path,a.lang,a.url,a.headings`;
        const { query, limit } = content;
        const statement =
          Array.from(query).length < 3
            ? sql`SELECT ${fields} FROM articles a WHERE instr(lower(title),lower(${query})) OR instr(lower(body),lower(${query})) ORDER BY path LIMIT ${limit}`
            : sql`SELECT ${fields} FROM search JOIN articles a ON a.rowid=search.rowid WHERE search MATCH ${'"' + query.replaceAll('"', '""') + '"'} ORDER BY rank,a.path LIMIT ${limit}`;
        return ok({
          results: reader
            .all(statement)
            .map(decode),
        });
      },
    ],
  );
const store = (
  reader: Reader,
  expected: number,
) => {
  const rows = reader.all(
    sql`SELECT version,count,(SELECT count(*) FROM articles) articles,(SELECT count(*) FROM search) search_count FROM release`,
  );
  const release = rows[0];
  const count = Number(release?.articles ?? 0);
  const version = String(release?.version ?? "");
  const ready =
    rows.length === 1 &&
    version.length > 0 &&
    expected > 0 &&
    count === expected &&
    release?.count === expected &&
    release.search_count === expected &&
    reader.all(
      sql`SELECT count(*) invalid FROM articles WHERE collection IS NOT 'docs' OR lang NOT IN ('ja','en') OR length(path) NOT BETWEEN 1 AND 1024 OR length(body) NOT BETWEEN 1 AND 131072 OR json_type(headings) IS NOT 'array' OR EXISTS (SELECT 1 FROM json_each(headings) WHERE type <> 'text')`,
    )[0]?.invalid === 0 &&
    reader.all(sql`PRAGMA integrity_check`)[0]
      ?.integrity_check === "ok";
  const cache = new Map<
    string,
    { expires: number; data: unknown }
  >();
  const cached = (
    call: Call,
  ): Result<unknown, string> => {
    const key = JSON.stringify([version, call]);
    const hit = fromNullable(cache.get(key));
    if (
      isSome(hit) &&
      hit.content.expires > Date.now()
    )
      return ok(hit.content.data);
    return pipe(
      run(reader, call),
      mapResult((data) => {
        if (cache.size >= 128) {
          const oldest = cache.keys().next();
          if (!oldest.done)
            cache.delete(oldest.value);
        }
        cache.set(key, {
          expires: Date.now() + 15000,
          data,
        });
        return data;
      }),
    );
  };
  return {
    ready,
    count,
    version,
    close: reader.close,
    invoke: (name: string, args: unknown) =>
      pipe(
        argumentsOf(name, args),
        chainResult(cached),
      ),
  };
};
export const publicIndex = (
  file: string,
  expected: number,
) => {
  const reader = openPublicDb(file);
  if (isErr(reader)) return reader;
  try {
    return ok(store(reader.content, expected));
  } catch {
    reader.content.close();
    return err(
      "Cannot read public index. Node 24 with SQLite FTS5 is required.",
    );
  }
};
