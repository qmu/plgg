import { createHash } from "node:crypto";
import {
  lstatSync,
  readdirSync,
  readFileSync,
} from "node:fs";
import { extname, join } from "node:path";
import {
  type Result,
  err,
  ok,
  pipe,
  isErr,
  isSome,
  chainResult,
  tryCatch,
  fromNullable,
} from "plgg";
import {
  parseFrontmatter,
  foldYaml,
} from "plgg-md";
import {
  type BundledSkill,
  type SkillFile,
  asBundledSkill,
  isSkillName,
  MAX_SKILL_RESOURCES,
  MAX_SKILL_BYTES,
} from "plgg-mcp";

const mimeTypes = new Map([
  [".md", "text/markdown"],
  [".markdown", "text/markdown"],
  [".json", "application/json"],
  [".yaml", "application/yaml"],
  [".yml", "application/yaml"],
  [".ts", "text/typescript"],
  [".js", "text/javascript"],
  [".html", "text/html"],
  [".css", "text/css"],
  [".csv", "text/csv"],
  [".xml", "application/xml"],
  [".svg", "image/svg+xml"],
]);

export const mimeTypeOf = (
  relativePath: string,
): string =>
  mimeTypes.get(
    extname(relativePath).toLowerCase(),
  ) ?? "text/plain";

const names = (dir: string) =>
  readdirSync(dir)
    .filter((name) => name !== ".DS_Store")
    .sort();

// Keep the BOM and line endings in the bytes clients will hash.
const utf8 = new TextDecoder("utf-8", {
  fatal: true,
  ignoreBOM: true,
});

const readFiles = (
  directory: string,
  base: string,
): Result<ReadonlyArray<SkillFile>, string> => {
  const files: SkillFile[] = [];
  let total = 0;
  // Walk in lexical order and stop before reading an oversized file.
  const visit = (
    dir: string,
    prefix: string,
  ): Result<void, string> => {
    for (const name of names(dir)) {
      const path = join(dir, name);
      if (name.startsWith("."))
        return err("Hidden entry at " + path);
      const uri =
        prefix + encodeURIComponent(name);
      const stat = lstatSync(path);
      if (stat.isDirectory()) {
        const nested = visit(path, uri + "/");
        if (isErr(nested)) return nested;
        continue;
      }
      if (!stat.isFile())
        return err(
          "Expected a regular file at " + path,
        );
      if (
        files.length >= MAX_SKILL_RESOURCES ||
        total + stat.size > MAX_SKILL_BYTES
      )
        return err(
          "Skill exceeds file or byte limit at " +
            path,
        );
      const bytes = readFileSync(path);
      if (bytes.includes(0))
        return err("NUL byte in " + path);
      const text = tryCatch(
        (raw: Buffer) => utf8.decode(raw),
        () => "Invalid UTF-8 in " + path,
      )(bytes);
      if (isErr(text)) return text;
      total += bytes.byteLength;
      files.push({
        uri,
        mimeType: mimeTypeOf(name),
        digest:
          "sha256:" +
          createHash("sha256")
            .update(bytes)
            .digest("hex"),
        size: bytes.byteLength,
        text: text.content,
      });
    }
    return ok(undefined);
  };
  const result = visit(directory, base);
  return isErr(result) ? result : ok(files);
};

const readSkill = (
  directory: string,
  base: string,
): Result<BundledSkill, string> => {
  const uri = base + "SKILL.md";
  const files = readFiles(directory, base);
  if (isErr(files)) return files;
  const main = fromNullable(
    files.content.find(
      (file) => file.uri === uri,
    ),
  );
  if (!isSome(main)) return err("Missing " + uri);
  const parsed = parseFrontmatter(
    main.content.text.replace(/\r\n/g, "\n"),
  );
  if (isErr(parsed))
    return err(
      uri + " " + parsed.content.content.message,
    );
  const { data } = parsed.content.frontmatter;
  if (!isSome(data))
    return err("Missing frontmatter in " + uri);
  const skill = asBundledSkill({
    uri,
    frontmatter: foldYaml(data.content),
    files: files.content,
  });
  return isErr(skill)
    ? err(
        uri + " " + skill.content.content.message,
      )
    : skill;
};

const readBundle = (
  dir: string,
  authority: string,
): Result<
  ReadonlyArray<BundledSkill>,
  string
> => {
  if (
    !isSkillName(authority) ||
    authority.length > 63
  )
    return err("Invalid skill authority");
  const root = lstatSync(dir, {
    throwIfNoEntry: false,
  });
  if (root === undefined) return ok([]);
  if (!root.isDirectory())
    return err(
      "Expected a skills directory at " + dir,
    );
  const bundle: BundledSkill[] = [];
  // Account for the array brackets and separators incrementally.
  let size = 2;
  for (const name of names(dir)) {
    const path = join(dir, name);
    if (
      !isSkillName(name) ||
      !lstatSync(path).isDirectory()
    )
      return err(
        "Invalid skill directory " + path,
      );
    const skill = readSkill(
      path,
      "skill://" + authority + "/" + name + "/",
    );
    if (isErr(skill)) return skill;
    size +=
      Buffer.byteLength(
        JSON.stringify(skill.content),
      ) + (bundle.length ? 1 : 0);
    if (size > 4 * 1024 * 1024)
      return err("Skill bundle exceeds 4 MiB");
    bundle.push(skill.content);
  }
  return ok(bundle);
};

export const bundleSkills = (
  skillsDir: string,
  authority: string,
): Result<ReadonlyArray<BundledSkill>, string> =>
  pipe(
    tryCatch(
      (dir: string) => readBundle(dir, authority),
      (error) =>
        "Cannot read skills " + String(error),
    )(skillsDir),
    chainResult((result) => result),
  );
