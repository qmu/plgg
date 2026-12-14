import {
  existsSync,
  readFileSync,
} from "node:fs";
import { join } from "node:path";
import { err, ok, type Result } from "plgg";
import {
  object,
  slug,
  publicBundleOf,
  type PublicBundle,
} from "plgg-cms/public/dataBundle";
import { publicRows } from "plgg-cms/content/Ingest/usecase/buildPublicIndex";
import { type PublicRow } from "plgg-cms/content/Query/usecase/memoryIndex";

export const edgeBundle = (
  corpora: Parameters<typeof publicRows>[0],
  site: string,
  base: string,
  expected: number,
): Result<PublicBundle | PublicRow[], string> => {
  const read = (path: string) =>
    readFileSync(join(site, path), "utf8");
  const json = (path: string): unknown =>
    JSON.parse(read(path));
  try {
    // the data collection lives under the site root or
    // under one language edition's mount (e.g. /ja)
    const edition =
      [
        "",
        ...corpora
          .map((c) =>
            c.mount.replace(/^\/+|\/+$/g, ""),
          )
          .filter(Boolean)
          .map((mount) => "/" + mount),
      ].find((mount) =>
        existsSync(
          join(site, mount, "api/openapi.json"),
        ),
      ) ?? "";
    const spec = existsSync(
      join(site, edition, "api/openapi.json"),
    )
      ? json(edition + "/api/openapi.json")
      : {};
    if (
      !object(spec) ||
      !("x-plgg-collection" in spec)
    )
      return publicRows(
        corpora,
        site,
        base,
        expected,
      );
    const name = spec["x-plgg-collection"];
    if (
      !slug(name) ||
      !object(spec.components) ||
      !object(spec.components.schemas)
    )
      return err(
        "Invalid collection declaration",
      );
    const root = edition + "/api/data/" + name;
    const envelope = json(root + ".json");
    if (
      !object(envelope) ||
      envelope.collection !== name ||
      typeof envelope.schema !== "string" ||
      !Array.isArray(envelope.items)
    )
      return err("Invalid collection envelope");
    const schema =
      spec.components.schemas[
        envelope.schema.split("/").pop() ?? ""
      ];
    const origin = base.replace(/\/$/, "");
    const docs = publicRows(
      corpora,
      site,
      base,
      expected,
      true,
    );
    if (docs.__tag === "Err") return docs;
    const rows: unknown[] = [...docs.content];
    for (const item of envelope.items) {
      if (
        !object(item) ||
        !slug(item.id) ||
        typeof item.provider !== "string" ||
        typeof item.name !== "string"
      )
        return err("Invalid pricing record");
      const path = root + "/" + item.id;
      rows.push({
        collection: name,
        id: item.id,
        path: "/" + item.id,
        lang: "und",
        title: item.provider + " " + item.name,
        description: "",
        headings: [],
        url:
          origin +
          edition +
          "/data/" +
          name +
          "/" +
          item.id +
          "/",
        asOf: item.asOf,
        jsonUrl: origin + path + ".json",
        markdownUrl: origin + path + ".md",
        data: item,
        body: read(path + ".md"),
      });
    }
    const result = publicBundleOf({
      collections: [
        {
          kind: "data",
          name,
          title: envelope.title,
          schema,
          count: envelope.count,
          asOf: envelope.asOf,
          jsonUrl: origin + root + ".json",
          revision: envelope.revision,
        },
      ],
      rows,
    });
    if (result.__tag === "Err") return result;
    return Buffer.byteLength(
      JSON.stringify(result.content),
    ) >
      4 * 1024 * 1024
      ? err("Edge bundle exceeds 4 MiB")
      : ok(result.content);
  } catch (e) {
    return err(
      "Cannot read published data: " + String(e),
    );
  }
};
