const str = { type: "string" };
const bounded = (maxLength: number) => ({
  ...str,
  minLength: 1,
  maxLength,
});
const object = (
  properties: Record<string, unknown>,
  required = Object.keys(properties),
) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
});
const array = (items: unknown) => ({
  type: "array",
  items,
});
const identity = {
  collection: { const: "docs" },
  path: bounded(1024),
  lang: { enum: ["ja", "en"] },
  url: str,
  headings: array(str),
};
export const article = object({
  ...identity,
  title: str,
  description: str,
  body: bounded(131072),
});
const schemas: readonly [
  string,
  string,
  ReturnType<typeof object>,
  ReturnType<typeof object>,
][] = [
  [
    "search_content",
    "Search published articles",
    object(
      {
        query: bounded(256),
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
        },
      },
      ["query"],
    ),
    object({ results: array(object(identity)) }),
  ],
  [
    "get_article",
    "Read a published article by its exact path, as search_content returns it. Do not build a path from a title or URL: search first. A missed path answers with the nearest real paths.",
    object({
      collection: identity.collection,
      path: {
        ...identity.path,
        description:
          "An article path copied from a search_content result, e.g. /en/implementation/coding-standards",
      },
    }),
    article,
  ],
  [
    "list_collections",
    "List collections and article schemas",
    object({}),
    object({
      collections: array(
        object({
          name: str,
          schema: { type: "object" },
        }),
      ),
    }),
  ],
];
export const tools = schemas.map(
  ([
    name,
    description,
    inputSchema,
    outputSchema,
  ]) => ({
    name,
    description,
    inputSchema,
    outputSchema,
    annotations: { readOnlyHint: true },
  }),
);
