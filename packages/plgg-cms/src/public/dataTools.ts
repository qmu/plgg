import {
  defineVariant,
  match,
  ok,
  err,
  type Result,
  type Option,
  fromNullable,
} from "plgg";
import { article } from "plgg-cms/content/Schema/publicTools";
import {
  type PublicBundle,
  object,
} from "plgg-cms/public/dataBundle";

const string = { type: "string" };
const bounded = (maxLength: number) => ({
  ...string,
  minLength: 1,
  maxLength,
});
const integer = { type: "integer", minimum: 0 };
const array = (items: unknown) => ({
  type: "array",
  items,
});
const shape = (
  properties: Record<string, unknown>,
  required = Object.keys(properties),
) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const identity = {
  collection: string,
  path: string,
  title: string,
  url: string,
  lang: string,
  headings: array(string),
};
const data = {
  id: string,
  asOf: string,
  jsonUrl: string,
};
const summary = shape(
  { ...identity, ...data, description: string },
  Object.keys(identity),
);
const record = shape({
  ...identity,
  ...data,
  markdownUrl: string,
  description: string,
  body: string,
  data: { type: "object" },
});
const collection = bounded(100);
const catalog = {
  name: string,
  kind: string,
  schema: { type: "object" },
  count: integer,
};
const tool = (
  name: string,
  description: string,
  inputSchema: ReturnType<typeof shape>,
  outputSchema: Record<string, unknown>,
) => ({
  name,
  description,
  inputSchema,
  outputSchema,
  annotations: { readOnlyHint: true },
});
export const dataTools = [
  tool(
    "list_collections",
    "List published collections and schemas",
    shape({}),
    shape({
      collections: array(
        shape(
          {
            ...catalog,
            title: string,
            asOf: string,
            jsonUrl: string,
            revision: string,
          },
          Object.keys(catalog),
        ),
      ),
    }),
  ),
  tool(
    "list_records",
    "List record summaries",
    shape(
      {
        collection,
        limit: {
          ...integer,
          minimum: 1,
          maximum: 200,
        },
        offset: {
          ...integer,
          maximum: Number.MAX_SAFE_INTEGER,
        },
      },
      ["collection"],
    ),
    shape(
      {
        collection,
        kind: string,
        total: integer,
        items: array(summary),
        asOf: string,
      },
      ["collection", "kind", "total", "items"],
    ),
  ),
  tool(
    "search_content",
    "Search articles and records",
    shape(
      {
        query: bounded(256),
        collection,
        limit: {
          ...integer,
          minimum: 1,
          maximum: 50,
        },
      },
      ["query"],
    ),
    shape({ results: array(summary) }),
  ),
  tool(
    "get_article",
    "Read an article or record",
    shape({ collection, path: bounded(1024) }),
    { type: "object", oneOf: [article, record] },
  ),
];
const List = defineVariant("list_records")<{
  collection: string;
  offset: number;
  limit: number;
}>();
const Search = defineVariant("search_content")<{
  query: string;
  collection: Option<string>;
  limit: number;
}>();
const Get = defineVariant("get_article")<{
  path: string;
  collection: string;
}>();
const Catalog = defineVariant("list_collections")<
  Record<string, never>
>();
type Call = ReturnType<
  | typeof List.make
  | typeof Search.make
  | typeof Get.make
  | typeof Catalog.make
>;
const boundedText = (
  v: unknown,
  max: number,
): v is string =>
  typeof v === "string" &&
  !!v.trim() &&
  Array.from(v).length <= max;
const decode = (
  name: string,
  args: unknown,
  names: ReadonlySet<string>,
): Result<Call, string> => {
  const spec = dataTools.find(
    (t) => t.name === name,
  );
  if (
    !spec ||
    !object(args) ||
    Object.keys(args).some(
      (k) =>
        !Object.prototype.hasOwnProperty.call(
          spec.inputSchema.properties,
          k,
        ),
    )
  )
    return err("Invalid arguments");
  const { collection, path, query } = args;
  if (name === "list_collections")
    return ok(Catalog.make({}));
  if (
    (name !== "search_content" ||
      "collection" in args) &&
    (!boundedText(collection, 100) ||
      !names.has(collection))
  )
    return err("Unknown collection");
  if (name === "get_article")
    return typeof collection === "string" &&
      boundedText(path, 1024)
      ? ok(Get.make({ collection, path }))
      : err("Invalid path");
  const list = name === "list_records";
  const limit =
    "limit" in args ? args.limit : list ? 50 : 10;
  if (
    typeof limit !== "number" ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > (list ? 200 : 50)
  )
    return err("Invalid limit");
  if (list) {
    const offset =
      "offset" in args ? args.offset : 0;
    return typeof collection === "string" &&
      typeof offset === "number" &&
      Number.isSafeInteger(offset) &&
      offset >= 0
      ? ok(
          List.make({
            collection,
            offset,
            limit,
          }),
        )
      : err("Invalid offset");
  }
  return boundedText(query, 256)
    ? ok(
        Search.make({
          query: query.trim().toLowerCase(),
          collection: fromNullable(
            typeof collection === "string"
              ? collection
              : undefined,
          ),
          limit,
        }),
      )
    : err("Invalid query");
};

type Row = PublicBundle["rows"][number];
const project = (r: Row) => ({
  collection: r.collection,
  lang: r.lang,
  path: r.path,
  url: r.url,
  title: r.title,
  headings: r.headings,
  ...(r.lang === "und"
    ? {
        id: r.id,
        asOf: r.asOf,
        jsonUrl: r.jsonUrl,
      }
    : { description: r.description }),
});
const score = (r: Row, q: string) =>
  [r.title, r.path].some((s) =>
    s.toLowerCase().includes(q),
  )
    ? 3
    : r.headings.some((h) =>
          h.toLowerCase().includes(q),
        )
      ? 2
      : r.body.toLowerCase().includes(q)
        ? 1
        : 0;
export const dataIndex = ({
  collections,
  rows,
}: PublicBundle) => {
  const names = new Set([
    "docs",
    ...collections.map((c) => c.name),
  ]);
  return (
    name: string,
    args: unknown,
  ): Result<unknown, string> => {
    const call = decode(name, args, names);
    if (call.__tag === "Err") return call;
    return match(call.content)(
      [
        Catalog.pattern(),
        (): Result<unknown, string> =>
          ok({
            collections: [
              {
                name: "docs",
                kind: "docs",
                count: rows.filter(
                  (r) => r.collection === "docs",
                ).length,
                schema: article,
              },
              ...collections,
            ],
          }),
      ],
      [
        List.pattern(),
        ({
          content: { collection, limit, offset },
        }): Result<unknown, string> => {
          const found = rows.filter(
            (r) => r.collection === collection,
          );
          const meta = collections.find(
            (c) => c.name === collection,
          );
          return ok({
            collection,
            kind: meta ? "data" : "docs",
            ...(meta ? { asOf: meta.asOf } : {}),
            total: found.length,
            items: found
              .slice(offset, offset + limit)
              .map(project),
          });
        },
      ],
      [
        Search.pattern(),
        ({
          content: { collection, limit, query },
        }): Result<unknown, string> =>
          ok({
            results: rows
              .filter(
                (r) =>
                  collection.__tag === "None" ||
                  r.collection ===
                    collection.content,
              )
              .map((row) => ({
                row,
                score: score(row, query),
              }))
              .filter((hit) => hit.score > 0)
              .sort(
                (a, b) =>
                  b.score - a.score ||
                  a.row.path.localeCompare(
                    b.row.path,
                  ),
              )
              .slice(0, limit)
              .map((hit) => project(hit.row)),
          }),
      ],
      [
        Get.pattern(),
        ({
          content: { collection, path },
        }): Result<unknown, string> => {
          const found = rows.find(
            (r) =>
              r.collection === collection &&
              r.path ===
                (collection === "docs" ||
                path.startsWith("/")
                  ? path
                  : "/" + path),
          );
          return found
            ? ok(found)
            : err("Article unavailable");
        },
      ],
    );
  };
};
