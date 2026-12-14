import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { err, isErr, ok } from "plgg";
import {
  test,
  check,
  toBe,
  toEqual,
  all,
} from "plgg-test";
import { bundleSkills } from "plgg-cms/content/Ingest/usecase/skillBundle";

const source = [
  "---",
  "name: demo",
  "description: A demo",
  "license: MIT",
  "metadata:",
  "  author: plgg",
  "---",
  "読む",
  "",
].join("\r\n");
const fixture = <T>(
  run: (dir: string, skill: string) => T,
): T => {
  const dir = mkdtempSync(
    join(tmpdir(), "plgg-skills-"),
  );
  const skill = join(dir, "demo");
  try {
    mkdirSync(skill);
    return run(dir, skill);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

test("missing skills directory produces an empty bundle", () =>
  fixture((dir) =>
    check(
      bundleSkills(join(dir, "missing"), "plgg"),
      toEqual(ok([])),
    ),
  ));

test("skill bundle preserves CRLF, UTF-8 BOM, extra fields, sizes and SHA-256", () =>
  fixture((dir, skill) => {
    const child = "\uFEFFconst x = '例';\r\n";
    writeFileSync(
      join(dir, ".DS_Store"),
      "ignored",
    );
    writeFileSync(
      join(skill, "SKILL.md"),
      source,
    );
    mkdirSync(join(skill, "examples"));
    writeFileSync(
      join(skill, "examples", ".DS_Store"),
      "ignored",
    );
    writeFileSync(
      join(skill, "examples", "a.ts"),
      child,
    );
    const base = "skill://plgg-flow/demo/";
    const file = (
      path: string,
      mimeType: string,
      text: string,
    ) => ({
      uri: base + path,
      mimeType,
      text,
      digest:
        "sha256:" +
        createHash("sha256")
          .update(text)
          .digest("hex"),
      size: Buffer.byteLength(text),
    });
    return check(
      bundleSkills(dir, "plgg-flow"),
      toEqual(
        ok([
          {
            uri: base + "SKILL.md",
            frontmatter: {
              name: "demo",
              description: "A demo",
              license: "MIT",
              metadata: { author: "plgg" },
            },
            files: [
              file(
                "SKILL.md",
                "text/markdown",
                source,
              ),
              file(
                "examples/a.ts",
                "text/typescript",
                child,
              ),
            ],
          },
        ]),
      ),
    );
  }));

test("SKILL.md must exist and declare matching frontmatter", () =>
  fixture((dir, skill) =>
    all([
      check(
        isErr(bundleSkills(dir, "plgg")),
        toBe(true),
      ),
      ...[
        "# Demo",
        source.replace("demo", "wrong"),
        source.replace("A demo", '""'),
        source.replace("A demo", ">"),
      ].map((text) => {
        writeFileSync(
          join(skill, "SKILL.md"),
          text,
        );
        return check(
          isErr(bundleSkills(dir, "plgg")),
          toBe(true),
        );
      }),
    ]),
  ));

test("reject dotfiles and hidden directories with their paths", () =>
  fixture((dir, skill) => {
    writeFileSync(
      join(skill, "SKILL.md"),
      source,
    );
    const env = join(skill, ".env");
    writeFileSync(env, "private");
    const file = bundleSkills(dir, "plgg");
    unlinkSync(env);
    const hidden = join(skill, "docs", ".git");
    mkdirSync(hidden, { recursive: true });
    return all([
      check(
        file,
        toEqual(err("Hidden entry at " + env)),
      ),
      check(
        bundleSkills(dir, "plgg"),
        toEqual(err("Hidden entry at " + hidden)),
      ),
    ]);
  }));

test("reject invalid authorities, stray files and symlinks", () =>
  fixture((dir, skill) => {
    const main = join(skill, "SKILL.md");
    writeFileSync(main, source);
    const bad = [
      "",
      "Bad",
      "a--b",
      "a".repeat(64),
    ].every((id) => isErr(bundleSkills(dir, id)));
    symlinkSync(main, join(skill, "copy"));
    const child = isErr(
      bundleSkills(dir, "plgg"),
    );
    unlinkSync(join(skill, "copy"));
    symlinkSync(skill, join(dir, "other"));
    const top = isErr(bundleSkills(dir, "plgg"));
    unlinkSync(join(dir, "other"));
    writeFileSync(join(dir, "stray"), "");
    return check(
      bad &&
        child &&
        top &&
        isErr(bundleSkills(dir, "plgg")),
      toBe(true),
    );
  }));

test("reject binary, invalid UTF-8 and oversized serialized bundles", () =>
  fixture((dir, skill) => {
    writeFileSync(
      join(skill, "SKILL.md"),
      source,
    );
    return check(
      [
        Buffer.from([0]),
        Buffer.from([0xc3, 0x28]),
        Buffer.alloc(2 * 1024 * 1024, 34),
      ].every((bytes) => {
        writeFileSync(join(skill, "data"), bytes);
        return isErr(bundleSkills(dir, "plgg"));
      }),
      toBe(true),
    );
  }));
