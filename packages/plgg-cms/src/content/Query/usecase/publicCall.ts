import {
  defineVariant,
  ok,
  err,
  type Result,
  fromNullable,
  isSome,
} from "plgg";
import { tools } from "plgg-cms/content/Schema/publicTools";

export const Search = defineVariant(
  "search_content",
)<Readonly<{ query: string; limit: number }>>();
export const Article = defineVariant(
  "get_article",
)<
  Readonly<{ collection: string; path: string }>
>();
export const Collections = defineVariant(
  "list_collections",
)<Readonly<Record<string, never>>>();

/**
 * One validated call on the public, read-only MCP: the
 * same three tools whether the index is a SQLite file
 * (the Node server) or rows held in memory (the edge).
 */
export type PublicCall =
  | ReturnType<typeof Search.make>
  | ReturnType<typeof Article.make>
  | ReturnType<typeof Collections.make>;

const record = (
  value: unknown,
): value is Record<string, unknown> =>
  isSome(fromNullable(value)) &&
  typeof value === "object" &&
  !Array.isArray(value);
const bounded = (
  v: unknown,
  max: number,
): v is string =>
  typeof v === "string" &&
  v.trim().length > 0 &&
  Array.from(v).length <= max;

/**
 * Checks a tool call's name and arguments against the
 * published schema; anything else is refused.
 */
export const argumentsOf = (
  name: string,
  args: unknown,
): Result<PublicCall, string> => {
  const tool = tools.find((t) => t.name === name);
  if (
    !tool ||
    !record(args) ||
    Object.keys(args).some(
      (k) =>
        !Object.prototype.hasOwnProperty.call(
          tool.inputSchema.properties,
          k,
        ),
    )
  )
    return err("Invalid arguments");
  switch (name) {
    case "search_content": {
      const limit =
        "limit" in args ? args.limit : 10;
      return bounded(args.query, 256) &&
        typeof limit === "number" &&
        Number.isInteger(limit) &&
        limit >= 1 &&
        limit <= 50
        ? ok(
            Search.make({
              query: args.query.trim(),
              limit,
            }),
          )
        : err("Invalid search arguments");
    }
    case "get_article":
      return args.collection === "docs" &&
        bounded(args.path, 1024)
        ? ok(
            Article.make({
              collection: "docs",
              path: args.path,
            }),
          )
        : err("Invalid article arguments");
    case "list_collections":
      return ok(Collections.make({}));
    default:
      return err("Unknown tool");
  }
};
