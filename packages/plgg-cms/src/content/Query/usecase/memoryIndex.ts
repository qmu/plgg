import {
  match,
  ok,
  err,
  type Result,
  pipe,
  chainResult,
} from "plgg";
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
  type PublicCall,
} from "plgg-cms/content/Query/usecase/publicCall";

/**
 * One published article as the edge index carries it:
 * built from the site's own pages at build time and
 * bundled with the Worker, so nothing runs elsewhere.
 */
export type PublicRow = Readonly<{
  collection: "docs";
  path: string;
  lang: "ja" | "en";
  url: string;
  title: string;
  description: string;
  headings: ReadonlyArray<string>;
  body: string;
}>;

const identity = (row: PublicRow) => ({
  collection: row.collection,
  path: row.path,
  lang: row.lang,
  url: row.url,
  headings: row.headings,
});

// Case-insensitive substring match, title hits before
// body hits, then by path: the same reading the SQLite
// trigram phrase search gives a query.
const search = (
  rows: ReadonlyArray<PublicRow>,
  query: string,
  limit: number,
) => {
  const q = query.toLowerCase();
  return rows
    .map((row) => ({
      row,
      score: row.title.toLowerCase().includes(q)
        ? 2
        : row.body.toLowerCase().includes(q)
          ? 1
          : 0,
    }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) =>
      b.score !== a.score
        ? b.score - a.score
        : a.row.path < b.row.path
          ? -1
          : a.row.path > b.row.path
            ? 1
            : 0,
    )
    .slice(0, limit)
    .map((hit) => identity(hit.row));
};

const run =
  (rows: ReadonlyArray<PublicRow>) =>
  (call: PublicCall): Result<unknown, string> =>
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
        ({
          content,
        }): Result<unknown, string> => {
          const pool = rows.filter(
            (r) =>
              r.collection === content.collection,
          );
          const row = resolvePath(
            content.path,
            pool,
          );
          return row === undefined
            ? err(missMessage(content.path, pool))
            : ok(row);
        },
      ],
      [
        Search.pattern(),
        ({ content }): Result<unknown, string> =>
          ok({
            results: search(
              rows,
              content.query,
              content.limit,
            ),
          }),
      ],
    );

/**
 * The public tools over rows held in memory: validate,
 * then answer. No file, no database, no Node built-in.
 */
export const memoryIndex =
  (rows: ReadonlyArray<PublicRow>) =>
  (
    name: string,
    args: unknown,
  ): Result<unknown, string> =>
    pipe(
      argumentsOf(name, args),
      chainResult(run(rows)),
    );
