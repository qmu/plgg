import {
  readdirSync,
  readFileSync,
  existsSync,
  openSync,
  closeSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import {
  err,
  ok,
  isErr,
  isSome,
  type Result,
} from "plgg";
import { renderMarkdown } from "plgg-md";
import { renderedArticle } from "plgg-cms/content/Ingest/usecase/renderedArticle";
import { sql, exec, runScript } from "plgg-sql";
import { type PublicRow } from "plgg-cms/content/Query/usecase/memoryIndex";
import { openDb } from "plgg-cms/content/vendors/openDb";

const sources = (
  root: string,
  prefix = "",
): string[] =>
  readdirSync(join(root, prefix), {
    withFileTypes: true,
  }).flatMap((entry) => {
    const path = join(prefix, entry.name);
    // a site's own tree holds its installs and builds
    // beside the pages; none of those is an article
    return entry.isDirectory()
      ? entry.name === "node_modules" ||
        entry.name === "dist" ||
        entry.name.startsWith(".")
        ? []
        : sources(root, path)
      : entry.isFile() && path.endsWith(".md")
        ? [path]
        : [];
  });
const extract = (
  docs: string,
  site: string,
  base: string,
  relative: string,
  mount = "",
): Result<PublicRow[], string> => {
  // where the page sits in the built site: a corpus can
  // be mounted under a prefix (the English tree at `en/`)
  const file = mount
    ? mount.replace(/\/$/, "") + "/" + relative
    : relative;
  const path =
    "/" +
    file
      .replace(/\.md$/, "")
      .replace(/(^|\/)index$/, "");
  // a directory page (path/index.html), or the
  // clean-URL form VitePress writes (path.html)
  const page = [
    join(site, path, "index.html"),
    join(site, path + ".html"),
  ].find((f) => existsSync(f));
  if (page === undefined) return ok([]);
  const source = readFileSync(
    join(docs, relative),
    "utf8",
  ).replace(/^\uFEFF/, "");
  // only a doc page is an article: a home page is a
  // hero, a sheet is a figure, and neither has the
  // rendered article the index reads
  if (
    /^---\r?\n(?:(?!---).*\r?\n)*?layout:\s*(?!doc\s*\r?\n)\S+\s*\r?\n/.test(
      source,
    )
  )
    return ok([]);
  const doc = renderMarkdown(source);
  if (isErr(doc))
    return err(
      file + ": " + doc.content.content.message,
    );
  const { frontmatter } = doc.content;
  const hidden =
    isSome(frontmatter.data) &&
    frontmatter.data.content.some(([key, v]) =>
      ["draft", "private", "hidden"].includes(key)
        ? String(v.content) !== "false"
        : ["public", "published"].includes(key)
          ? String(v.content) !== "true"
          : key === "visibility"
            ? v.content !== "public"
            : key === "status" &&
              [
                "draft",
                "private",
                "unpublished",
              ].includes(String(v.content)),
    );
  if (hidden) return ok([]);
  const rendered = renderedArticle(
    readFileSync(page, "utf8"),
  );
  if (isErr(rendered))
    return err(file + ": " + rendered.content);
  const { body, headings, description } =
    rendered.content;
  return ok([
    {
      collection: "docs",
      path,
      lang: file.startsWith("en/") ? "en" : "ja",
      url:
        base.replace(/\/$/, "") +
        path
          .split("/")
          .map(encodeURIComponent)
          .join("/"),
      title: headings[0] ?? "",
      description,
      headings,
      body,
    },
  ]);
};
/**
 * Reads every published article of a built site into
 * rows — the edge MCP's bundled index — and checks the
 * count the caller expects.
 */
export const publicRows = (
  corpora: ReadonlyArray<
    Readonly<{ docs: string; mount: string }>
  >,
  site: string,
  base: string,
  expected: number,
): Result<PublicRow[], string> => {
  try {
    if (new URL(base).protocol !== "https:")
      return err("HTTPS base required");
  } catch {
    return err("HTTPS base required");
  }
  try {
    const results = corpora.flatMap((c) =>
      sources(c.docs)
        .sort()
        .map((path) =>
          extract(
            c.docs,
            site,
            base,
            path,
            c.mount,
          ),
        ),
    );
    const failed = results.find(isErr);
    if (failed && isErr(failed))
      return err(failed.content);
    const rows = results.flatMap((r) =>
      isErr(r) ? [] : r.content,
    );
    // 0 asks for no exact count: a site's build adds
    // pages, and only an empty corpus is a fault
    return rows.length > 0 &&
      (expected === 0 || rows.length === expected)
      ? ok(rows)
      : err(
          "Expected " +
            expected +
            " articles, got " +
            rows.length,
        );
  } catch {
    return err("Cannot read corpus");
  }
};
export const buildPublicIndex = async (
  docs: string,
  site: string,
  file: string,
  base: string,
  expected: number,
): Promise<Result<number, string>> => {
  try {
    if (new URL(base).protocol !== "https:")
      return err("HTTPS base required");
    const results = sources(docs)
      .sort()
      .map((path) =>
        extract(docs, site, base, path),
      );
    const rows = results.flatMap((r) =>
      isErr(r) ? [] : r.content,
    );
    const failed = results.find(isErr);
    if (failed && isErr(failed))
      return err(failed.content);
    if (!rows.length || rows.length !== expected)
      return err(
        "Expected " +
          expected +
          " articles, got " +
          rows.length,
      );
    closeSync(openSync(file, "wx"));
    try {
      const db = openDb(file);
      try {
        const schema = await runScript(db)(
          "CREATE TABLE articles(collection TEXT,path TEXT PRIMARY KEY,lang TEXT,url TEXT,title TEXT,description TEXT,headings TEXT,body TEXT); CREATE VIRTUAL TABLE search USING fts5(title,body,tokenize='trigram'); CREATE TABLE release(version TEXT,count INTEGER);",
        );
        if (isErr(schema)) {
          unlinkSync(file);
          return err(
            "Node 24 SQLite FTS5 required",
          );
        }
        // Write one bound statement at a time on the candidate connection.
        for (const r of rows) {
          const inserted = await exec(db)(
            sql`INSERT INTO articles VALUES ('docs',${r.path},${r.lang},${r.url},${r.title},${r.description},${JSON.stringify(r.headings)},${r.body})`,
          );
          if (isErr(inserted)) {
            unlinkSync(file);
            return err("Article insert failed");
          }
        }
        const version = createHash("sha256")
          .update(JSON.stringify(rows))
          .digest("hex");
        const search = await exec(db)(
          sql`INSERT INTO search(rowid,title,body) SELECT rowid,title,body FROM articles`,
        );
        const release = await exec(db)(
          sql`INSERT INTO release VALUES (${version},${rows.length})`,
        );
        await db.execScript(
          "PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode=DELETE;",
        );
        if (isErr(search) || isErr(release)) {
          unlinkSync(file);
          return err("Index write failed");
        }
        return ok(rows.length);
      } finally {
        db.close();
      }
    } catch {
      unlinkSync(file);
      return err("Cannot write index");
    }
  } catch {
    return err(
      "Cannot read corpus or create candidate",
    );
  }
};
