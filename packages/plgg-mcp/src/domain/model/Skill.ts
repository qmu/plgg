import {
  type InvalidError,
  type Result,
  chainResult,
  err,
  isErr,
  ok,
  pipe,
  tryCatch,
} from "plgg";
import {
  type JsonObject,
  asJsonObject,
  decodeArray,
  invalidWire,
  isJsonObject,
} from "plgg-mcp/domain/model/Json";
import { type ResourceDescriptor } from "plgg-mcp/domain/model/Server";

export const SKILLS_EXTENSION =
  "io.modelcontextprotocol/skills";
export const MAX_SKILL_RESOURCES = 512;
export const MAX_SKILL_BYTES = 16 * 1024 * 1024;

export type SkillFrontmatter = JsonObject &
  Readonly<{
    name: string;
    description: string;
  }>;

export type SkillResourceManifest = JsonObject &
  Readonly<{
    uri: string;
    digest: string;
    size: number;
  }>;

export type SkillDescriptor = JsonObject &
  Readonly<{
    uri: string;
    frontmatter: SkillFrontmatter;
    resources:
      | ReadonlyArray<SkillResourceManifest>
      | "dynamic";
    _meta?: JsonObject;
  }>;

export type SkillFile = Readonly<{
  uri: string;
  mimeType: string;
  digest: string;
  size: number;
  text: string;
}>;

export type BundledSkill = Readonly<{
  uri: string;
  frontmatter: SkillFrontmatter;
  files: ReadonlyArray<SkillFile>;
  _meta?: JsonObject;
}>;

export const isSkillName = (
  v: unknown,
): v is string =>
  typeof v === "string" &&
  v.length <= 64 &&
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);

const isFrontmatter = (
  v: JsonObject,
): v is SkillFrontmatter =>
  isSkillName(v.name) &&
  typeof v.description === "string" &&
  v.description.trim().length > 0 &&
  Array.from(v.description).length <= 1024;

const isPathSegment = (part: string): boolean => {
  const decoded = tryCatch(decodeURIComponent)(
    part,
  );
  return (
    !isErr(decoded) &&
    decoded.content !== "." &&
    decoded.content !== ".." &&
    !/[\/\0]/.test(decoded.content) &&
    /^[a-zA-Z0-9._~!$&'()*+,=:@;%-]+$/.test(part)
  );
};

const isFileUri = (uri: string): boolean => {
  const [, , authority, name, ...path] =
    uri.split("/");
  return (
    uri.startsWith("skill://") &&
    isSkillName(authority) &&
    authority.length <= 63 &&
    isSkillName(name) &&
    path.length > 0 &&
    path.every(isPathSegment)
  );
};

export const asSkillFile = (
  v: unknown,
): Result<SkillFile, InvalidError> =>
  pipe(
    asJsonObject(v),
    chainResult(
      ({ uri, mimeType, digest, size, text }) =>
        typeof uri === "string" &&
        isFileUri(uri) &&
        typeof mimeType === "string" &&
        mimeType.trim().length > 0 &&
        typeof digest === "string" &&
        /^sha256:[0-9a-f]{64}$/.test(digest) &&
        typeof text === "string" &&
        !text.includes("\0") &&
        typeof size === "number" &&
        size <= MAX_SKILL_BYTES &&
        new TextEncoder().encode(text)
          .byteLength === size
          ? ok({
              uri,
              mimeType,
              digest,
              size,
              text,
            })
          : err(
              invalidWire("Invalid skill file"),
            ),
    ),
  );

const uniqueUris = (
  entries: ReadonlyArray<{ uri: string }>,
): boolean =>
  new Set(entries.map(({ uri }) => uri)).size ===
  entries.length;

export const asBundledSkill = (
  v: unknown,
): Result<BundledSkill, InvalidError> =>
  pipe(
    asJsonObject(v),
    chainResult(
      (
        value,
      ): Result<BundledSkill, InvalidError> => {
        const { uri, frontmatter, files, _meta } =
          value;
        if (
          frontmatter === undefined ||
          !isJsonObject(frontmatter) ||
          !isFrontmatter(frontmatter) ||
          typeof uri !== "string" ||
          uri.split("/").length !== 5 ||
          !uri.endsWith(
            "/" + frontmatter.name + "/SKILL.md",
          ) ||
          (_meta !== undefined &&
            !isJsonObject(_meta))
        )
          return err(
            invalidWire(
              "Invalid skill URI or frontmatter",
            ),
          );
        if (
          !Array.isArray(files) ||
          files.length < 1 ||
          files.length > MAX_SKILL_RESOURCES
        )
          return err(
            invalidWire(
              "Invalid skill file count",
            ),
          );
        const decoded =
          decodeArray(asSkillFile)(files);
        if (isErr(decoded)) return decoded;
        const entries = decoded.content;
        const root = uri.slice(
          0,
          -"SKILL.md".length,
        );
        return uniqueUris(entries) &&
          entries.some(
            (file) =>
              file.uri === uri &&
              file.mimeType === "text/markdown",
          ) &&
          entries.every((file) =>
            file.uri.startsWith(root),
          ) &&
          entries.reduce(
            (total, file) => total + file.size,
            0,
          ) <= MAX_SKILL_BYTES
          ? ok({
              uri,
              frontmatter,
              files: entries,
              ...(_meta === undefined
                ? {}
                : { _meta }),
            })
          : err(
              invalidWire(
                "Invalid skill manifest",
              ),
            );
      },
    ),
  );

export const asSkillBundle = (
  v: unknown,
): Result<
  ReadonlyArray<BundledSkill>,
  InvalidError
> =>
  pipe(
    decodeArray(asBundledSkill)(v),
    chainResult((skills) =>
      uniqueUris(skills)
        ? ok(skills)
        : err(invalidWire("Duplicate skill URI")),
    ),
  );

export const skillDescriptorOf = ({
  uri,
  frontmatter,
  files,
  _meta,
}: BundledSkill): SkillDescriptor => ({
  uri,
  frontmatter,
  resources: files.map(
    ({ uri, digest, size }) => ({
      uri,
      digest,
      size,
    }),
  ),
  ...(_meta === undefined ? {} : { _meta }),
});

const resourceName = (uri: string): string => {
  const path = uri.slice(
    uri.indexOf("/", "skill://".length) + 1,
  );
  const name = tryCatch(decodeURIComponent)(path);
  return isErr(name) ? path : name.content;
};

export const skillResourcesOf = (
  skill: BundledSkill,
): ReadonlyArray<ResourceDescriptor> =>
  skill.files.map(({ uri, mimeType }) =>
    uri === skill.uri
      ? {
          uri,
          name: skill.frontmatter.name,
          description:
            skill.frontmatter.description,
          mimeType: "text/markdown",
        }
      : {
          uri,
          name: resourceName(uri),
          mimeType,
        },
  );
