import {
  isPublicPage,
  parseFrontmatter,
  type MarkdownDoc,
} from "plgg-md";
import {
  getOr,
  ok,
  err,
  type Result,
} from "plgg";
import { assetHref } from "plggpress/Href/usecase/href";
import { isPaneFilename } from "plggpress/Pane/usecase/paneHeaders";
import { type Collection } from "plggpress/vendors/node/dataFile";
import { type DataPage } from "plggpress/Data/views";
import {
  violations,
  type DataViolations,
  type Violation,
  type Fields,
} from "plggpress/Data/schema";

export type PageSource = Readonly<{
  route: string;
  doc: MarkdownDoc;
  source: string;
}>;
const str = { type: "string" };
const shape = (properties: Fields) => ({
  type: "object",
  required: Object.keys(properties),
  properties,
  additionalProperties: false,
});
const array = (items: Fields) => ({
  type: "array",
  items,
});
const integer = { type: "integer" };
const summary = {
  kind: { const: "page" },
  path: str,
  lang: str,
  title: str,
  description: str,
  layout: str,
  urls: shape({
    html: str,
    json: str,
    markdown: str,
  }),
};
const pageSchema = shape({
  ...summary,
  headings: array(
    shape({
      level: integer,
      text: str,
      slug: str,
    }),
  ),
  markdown: str,
});
const indexSchema = (item: Fields) =>
  shape({ count: integer, items: array(item) });
const response = (
  type: string,
  schema: Fields,
) => ({
  get: {
    responses: {
      "200": {
        description: "OK",
        content: { [type]: { schema } },
      },
    },
  },
});
const encoded = (path: string) =>
  path
    .split("/")
    .map(encodeURIComponent)
    .join("/");

export const emitApi = (
  data: Collection,
  pages: ReadonlyMap<string, DataPage>,
  sources: readonly PageSource[],
  base: string,
  lang: string,
  siteTitle: string,
  assets: Map<string, Uint8Array>,
): Result<
  Map<string, string>,
  DataViolations
> => {
  const paths = new Map<string, Fields>();
  const alternates = new Map<string, string>();
  const issues: Violation[] = [];
  const files = new Set<string>();
  const dirs = new Set<string>();
  const url = assetHref(base);
  const add = (
    path: string,
    body: string,
    schema: Fields,
  ) => {
    const key = path.slice(1);
    const normalized = key
      .normalize()
      .toLowerCase();
    const parts = normalized.split("/");
    const leaf = parts.pop() ?? "";
    if (
      isPaneFilename(leaf) ||
      leaf.endsWith(".pane.json") ||
      /[\\%?#\p{Cc}\p{Cs}]/u.test(key) ||
      parts.some(
        (k) => !k || k === "." || k === "..",
      )
    )
      issues.push({
        file: key,
        pointer: "",
        reason:
          "reserved or invalid API filename",
      });
    let prefix = "";
    for (const part of parts) {
      prefix = prefix
        ? prefix + "/" + part
        : part;
      if (files.has(prefix))
        issues.push({
          file: key,
          pointer: "",
          reason: "API file blocks directory",
        });
      dirs.add(prefix);
    }
    if (
      dirs.has(normalized) ||
      files.has(normalized) ||
      assets.has(key)
    )
      issues.push({
        file: key,
        pointer: "",
        reason: "API output collision",
      });
    files.add(normalized);
    assets.set(
      key,
      new TextEncoder().encode(body),
    );
    paths.set(
      encoded(path),
      response(
        path.endsWith(".md")
          ? "text/markdown"
          : "application/json",
        schema,
      ),
    );
  };
  const pair = (
    path: string,
    value: unknown,
    schema: Fields,
    markdown: string,
  ) => {
    add(
      path + ".json",
      JSON.stringify(value),
      schema,
    );
    add(path + ".md", markdown, str);
  };
  const {
    config,
    contract,
    items,
    asOf,
    revision,
  } = data;
  const root = "/api/data/" + config.name;
  const ref =
    "#/components/schemas/" + config.schema;
  const metadata = {
    collection: config.name,
    title: contract.title,
    schema: url("/api/openapi.json") + ref,
    asOf,
    revision,
    count: items.length,
  };
  const envelope = shape({
    collection: str,
    title: str,
    schema: str,
    asOf: str,
    revision: str,
    count: integer,
    items: array({ $ref: ref }),
  });
  for (const [path, page] of pages) {
    alternates.set(path, url(page.api));
    if (page.api === root)
      pair(
        root,
        { ...metadata, items },
        envelope,
        page.markdown,
      );
    else if (page.record)
      pair(
        page.api,
        page.record,
        { $ref: ref },
        page.markdown,
      );
  }
  const summaries = [];
  for (const { route, doc, source } of sources) {
    if (!isPublicPage(doc.frontmatter)) continue;
    const parsed = parseFrontmatter(
      source
        .replace(/^\uFEFF/, "")
        .replace(/\r\n?/g, "\n"),
    );
    if (parsed.__tag === "Err") {
      issues.push({
        file: route,
        pointer: "",
        reason: parsed.content.content.message,
      });
      continue;
    }
    if (!isPublicPage(parsed.content.frontmatter))
      continue;
    const path =
      "/api/pages/" +
      (route.slice(1, -1) || "index");
    const api = url(encoded(path));
    const layout = getOr("doc")(
      doc.frontmatter.layout,
    );
    const meta = {
      kind: "page",
      path: route,
      lang,
      title: getOr(
        layout === "home" ? siteTitle : route,
      )(doc.firstHeading),
      description: getOr("")(
        doc.frontmatter.description,
      ),
      layout,
      urls: {
        html: url(encoded(route)),
        json: api + ".json",
        markdown: api + ".md",
      },
    };
    summaries.push(meta);
    alternates.set(
      route.slice(0, -1) || "/",
      api,
    );
    const markdown = parsed.content.body;
    pair(
      path,
      {
        ...meta,
        headings: doc.headings.map(
          ({ level, text, slug }) => ({
            level,
            text,
            slug,
          }),
        ),
        markdown,
      },
      pageSchema,
      markdown,
    );
  }
  pair(
    "/api/pages",
    { count: summaries.length, items: summaries },
    indexSchema(shape(summary)),
    summaries
      .map(
        (p) =>
          "- [" +
          p.path +
          "](" +
          p.urls.markdown +
          ")",
      )
      .join("\n") + "\n",
  );
  const spec = "/api/openapi.json";
  paths.set(
    spec,
    response("application/json", {
      type: "object",
    }),
  );
  add(
    spec,
    JSON.stringify({
      openapi: "3.1.0",
      info: contract.info,
      servers: [
        { url: base.replace(/\/$/, "") || "/" },
      ],
      components: {
        schemas: {
          [config.schema]: contract.schema,
        },
      },
      paths: Object.fromEntries(paths),
      "x-plgg-collection": config.name,
    }),
    { type: "object" },
  );
  return issues.length
    ? err(violations(issues))
    : ok(alternates);
};
