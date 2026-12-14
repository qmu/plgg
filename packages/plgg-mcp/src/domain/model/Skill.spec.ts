import { isErr, ok } from "plgg";
import {
  test,
  check,
  toBe,
  toEqual,
} from "plgg-test";
import {
  isSkillName,
  asSkillBundle,
  MAX_SKILL_BYTES,
  MAX_SKILL_RESOURCES,
} from "plgg-mcp/domain/model/Skill";

const base = "skill://plgg/using-result/";
const main = {
  uri: base + "SKILL.md",
  mimeType: "text/markdown",
  digest:
    "sha256:2d711642b726b04401627ca9fbac32f5c8530fb1903cc4db02258717921a4881",
  size: 1,
  text: "x",
};
const child = {
  ...main,
  uri: base + "references/start.md",
};
const skill = {
  uri: main.uri,
  frontmatter: {
    name: "using-result",
    description: "Handle errors",
    metadata: { version: 1 },
  },
  files: [main, child],
  _meta: { source: "docs" },
};

test("skill names accept lowercase words and numbers up to 64 characters", () =>
  check(
    isSkillName("a".repeat(64)) &&
      isSkillName("x-42") &&
      [
        "",
        "a".repeat(65),
        "-a",
        "a-",
        "a--b",
        "A",
        "a_b",
        42,
      ].every((name) => !isSkillName(name)),
    toBe(true),
  ));

test("a multi-file bundle preserves author metadata", () =>
  check(
    asSkillBundle([skill]),
    toEqual(ok([skill])),
  ));

test("invalid identities, descriptions and duplicate skills fail closed", () =>
  check(
    isErr(asSkillBundle([skill, skill])) &&
      [
        { name: "other" },
        { name: "Bad" },
        { description: " " },
        { description: "x".repeat(1025) },
      ].every((fields) =>
        isErr(
          asSkillBundle([
            {
              ...skill,
              frontmatter: {
                ...skill.frontmatter,
                ...fields,
              },
            },
          ]),
        ),
      ),
    toBe(true),
  ));

test("files must include the entry point, stay beneath it and have unique URIs, valid digest syntax and exact sizes", () =>
  check(
    [
      [],
      [child],
      [main, main],
      [main, { ...child, uri: base + "../else" }],
      [
        main,
        {
          ...child,
          uri: "skill://plgg/other/example",
        },
      ],
      [{ ...main, digest: "sha256:1234" }],
      [{ ...main, size: 2 }],
    ].every((files) =>
      isErr(asSkillBundle([{ ...skill, files }])),
    ),
    toBe(true),
  ));

test("file count and combined byte limits apply per skill", () => {
  const extra = Array.from(
    { length: MAX_SKILL_RESOURCES },
    (_, i) => ({ ...child, uri: base + i }),
  );
  const full = {
    ...child,
    size: MAX_SKILL_BYTES,
    text: "x".repeat(MAX_SKILL_BYTES),
  };
  return check(
    [
      [main, ...extra],
      [main, full],
    ].every((files) =>
      isErr(asSkillBundle([{ ...skill, files }])),
    ),
    toBe(true),
  );
});
