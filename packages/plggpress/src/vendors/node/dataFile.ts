import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readdirSync,
  readSync,
} from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { ok, err, type Result } from "plgg";
import {
  compile,
  slug,
  object,
  validate,
  violations,
  type Contract,
  type DataViolations,
  type Fields,
  type Plan,
  type Violation,
} from "plggpress/Data/schema";
import { type DataConfig } from "plggpress/SiteConfig/model/SiteConfig";

const read = (
  root: string,
  file: string,
  limit: number,
): Result<Fields, Violation> => {
  try {
    const fd = openSync(
      join(root, file),
      constants.O_RDONLY |
        constants.O_NOFOLLOW |
        constants.O_NONBLOCK,
    );
    try {
      if (!fstatSync(fd).isFile())
        return err({
          file,
          pointer: "",
          reason: "expected regular file",
        });
      const bytes = Buffer.alloc(limit + 1);
      let size = 0;
      while (size <= limit) {
        const n = readSync(
          fd,
          bytes,
          size,
          bytes.length - size,
          null,
        );
        if (!n) break;
        size += n;
      }
      if (size > limit)
        return err({
          file,
          pointer: "",
          reason:
            "file exceeds " + limit + " bytes",
        });
      const value: unknown = JSON.parse(
        new TextDecoder("utf8", {
          fatal: true,
        }).decode(bytes.subarray(0, size)),
      );
      return object(value)
        ? ok(value)
        : err({
            file,
            pointer: "",
            reason: "expected JSON object",
          });
    } finally {
      closeSync(fd);
    }
  } catch (e) {
    return err({
      file,
      pointer: "",
      reason: String(e),
    });
  }
};
export type Collection = Readonly<{
  config: DataConfig;
  contract: Contract;
  items: readonly Plan[];
  revision: string;
  asOf: string;
}>;
export const loadData = (
  root: string,
  config: DataConfig,
): Result<Collection, DataViolations> => {
  const file =
    config.openapi ?? "data/openapi.json";
  const dir = "data/" + config.name;
  let path = file;
  try {
    if (
      !root ||
      !slug(config.name) ||
      ["docs", "snapshots", "index"].includes(
        config.name,
      ) ||
      !/^data\/[a-zA-Z0-9_-]+\.json$/.test(
        file,
      ) ||
      !lstatSync(join(root, "data")).isDirectory()
    )
      return err(
        violations([
          {
            file,
            pointer: "",
            reason:
              "expected configDir and data/<name>.json in a regular directory",
          },
        ]),
      );
    const doc = read(root, file, 131072);
    if (doc.__tag === "Err")
      return err(violations([doc.content]));
    const schema = compile(
      doc.content,
      config.schema,
      file,
    );
    if (schema.__tag === "Err") return schema;
    path = dir;
    if (!lstatSync(join(root, dir)).isDirectory())
      return err(
        violations([
          {
            file: dir,
            pointer: "",
            reason: "expected regular directory",
          },
        ]),
      );
    const files = readdirSync(
      join(root, dir),
    ).sort();
    if (!files.length || files.length > 200)
      return err(
        violations([
          {
            file: dir,
            pointer: "",
            reason: "expected 1 to 200 records",
          },
        ]),
      );
    const issues: Violation[] = [];
    const ids = new Map<string, string>();
    const items: Plan[] = [];
    for (const entry of files) {
      const file = dir + "/" + entry;
      const report = (
        pointer: string,
        reason: string,
      ) => issues.push({ file, pointer, reason });
      if (!entry.endsWith(".json")) {
        report("", "expected <id>.json");
        continue;
      }
      const row = read(root, file, 8192);
      if (row.__tag === "Err") {
        issues.push(row.content);
        continue;
      }
      const { id } = row.content;
      if (typeof id === "string") {
        const first = ids.get(id.toLowerCase());
        if (first)
          report(
            "/id",
            "duplicate id " + id + " in " + first,
          );
        else ids.set(id.toLowerCase(), file);
        if (entry !== id + ".json")
          report(
            "/id",
            "id " +
              id +
              " does not match filename " +
              entry,
          );
      }
      if (
        validate(
          row.content,
          schema.content,
          report,
        )
      )
        items.push(row.content);
    }
    if (issues.length)
      return err(violations(issues));
    items.sort((a, b) =>
      a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
    );
    const canonical = items.map((item) =>
      Object.fromEntries(
        Object.keys(item)
          .sort()
          .map((k) => [k, item[k]]),
      ),
    );
    const revision = createHash("sha256")
      .update(JSON.stringify(canonical))
      .digest("hex");
    return ok({
      config,
      contract: schema.content,
      items,
      revision,
      asOf: items.reduce(
        (max, item) =>
          item.asOf > max ? item.asOf : max,
        "",
      ),
    });
  } catch (e) {
    return err(
      violations([
        {
          file: path,
          pointer: "",
          reason: String(e),
        },
      ]),
    );
  }
};

/** Reserve both trees before copying static assets, including ancestor files. */
export const checkRoots = (
  assetsDir: string,
  paths: readonly string[],
): Result<void, DataViolations> => {
  const reserved = (path: string) =>
    /^\/?(?:api|data)(?:\/|$)/i.test(path);
  try {
    const collision =
      paths.find(reserved) ||
      (assetsDir &&
        readdirSync(assetsDir).find(reserved));
    if (collision)
      return err(
        violations([
          {
            file: collision,
            pointer: "",
            reason: "reserved data or API output",
          },
        ]),
      );
  } catch (e) {
    if (!object(e) || e.code !== "ENOENT")
      return err(
        violations([
          {
            file: assetsDir,
            pointer: "",
            reason: String(e),
          },
        ]),
      );
  }
  return ok(undefined);
};
