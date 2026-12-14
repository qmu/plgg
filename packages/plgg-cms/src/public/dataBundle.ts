import { type Result, ok, err } from "plgg";
import {
  asJsonObject,
  type JsonObject,
} from "plgg-mcp";
import { type PublicRow } from "plgg-cms/content/Query/usecase/memoryIndex";

export type DataRow = Readonly<
  Omit<PublicRow, "collection" | "lang"> & {
    collection: string;
    lang: "und";
    id: string;
    asOf: string;
    jsonUrl: string;
    markdownUrl: string;
    data: JsonObject;
  }
>;
export type DataCollection = Readonly<{
  kind: "data";
  name: string;
  title: string;
  schema: JsonObject;
  count: number;
  asOf: string;
  jsonUrl: string;
  revision: string;
}>;
export type PublicBundle = Readonly<{
  collections: readonly DataCollection[];
  rows: readonly (PublicRow | DataRow)[];
}>;
export const object = (
  v: unknown,
): v is Record<string, unknown> =>
  typeof v === "object" &&
  v !== null &&
  !Array.isArray(v);
export const slug = (v: unknown): v is string =>
  typeof v === "string" &&
  v.length <= 100 &&
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const date = (v: unknown): v is string =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().startsWith(v);
const shared = (v: Record<string, unknown>) =>
  typeof v.path === "string" &&
  typeof v.title === "string" &&
  typeof v.description === "string" &&
  typeof v.url === "string" &&
  typeof v.body === "string" &&
  v.body.length <= 131072 &&
  Array.isArray(v.headings) &&
  v.headings.every(
    (h: unknown) => typeof h === "string",
  );
export const isPublicRow = (
  v: unknown,
): v is PublicRow =>
  object(v) &&
  shared(v) &&
  v.collection === "docs" &&
  (v.lang === "ja" || v.lang === "en");
const isCollection = (
  v: unknown,
): v is DataCollection =>
  object(v) &&
  v.kind === "data" &&
  slug(v.name) &&
  v.name !== "docs" &&
  typeof v.title === "string" &&
  date(v.asOf) &&
  typeof v.jsonUrl === "string" &&
  Number.isSafeInteger(v.count) &&
  typeof v.revision === "string" &&
  /^[a-f0-9]{64}$/.test(v.revision) &&
  object(v.schema) &&
  v.schema.type === "object" &&
  v.schema.additionalProperties === false &&
  object(v.schema.properties) &&
  asJsonObject(v.schema).__tag === "Ok";
const isRecord = (v: unknown): v is DataRow =>
  object(v) &&
  shared(v) &&
  v.lang === "und" &&
  slug(v.collection) &&
  slug(v.id) &&
  v.path === "/" + v.id &&
  date(v.asOf) &&
  typeof v.jsonUrl === "string" &&
  typeof v.markdownUrl === "string" &&
  object(v.data) &&
  v.data.id === v.id &&
  v.data.asOf === v.asOf &&
  asJsonObject(v.data).__tag === "Ok";

export const publicBundleOf = (
  value: unknown,
): Result<PublicBundle, string> => {
  const input = Array.isArray(value)
    ? { collections: [], rows: value }
    : value;
  if (
    !object(input) ||
    !Array.isArray(input.collections) ||
    !Array.isArray(input.rows)
  )
    return err("Invalid public bundle");
  const collections: DataCollection[] = [];
  const rows: (PublicRow | DataRow)[] = [];
  const names = new Set<string>();
  for (const entry of input.collections) {
    if (
      !isCollection(entry) ||
      names.has(entry.name)
    )
      return err(
        "Invalid or duplicate collection",
      );
    names.add(entry.name);
    collections.push(entry);
  }
  const seen = new Set<string>();
  for (const row of input.rows) {
    if (
      !isPublicRow(row) &&
      (!isRecord(row) ||
        !names.has(row.collection))
    )
      return err("Invalid public row");
    const key = row.collection + ":" + row.path;
    if (seen.has(key))
      return err("Duplicate public row " + key);
    seen.add(key);
    rows.push(row);
  }
  for (const collection of collections) {
    const entries = rows.filter(
      (r) =>
        r.lang === "und" &&
        r.collection === collection.name,
    );
    if (
      entries.length !== collection.count ||
      entries.reduce(
        (max, r) =>
          r.lang === "und" && r.asOf > max
            ? r.asOf
            : max,
        "",
      ) !== collection.asOf
    )
      return err("Collection metadata mismatch");
  }
  return ok({ collections, rows });
};
