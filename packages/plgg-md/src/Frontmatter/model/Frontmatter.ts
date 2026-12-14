import {
  type SoftStr,
  type Option,
  isSome,
  none,
  some,
  match,
  matchOption,
  fromNullable,
} from "plgg";
import {
  type YValue,
  type YamlMap,
  yStr$,
  yNum$,
  yBool$,
  ySeq$,
  yMap$,
  yNone$,
} from "plgg-md/Yaml/model/YamlValue";

/**
 * The parsed leading frontmatter (D8). The full `---`
 * block is parsed into a {@link YamlMap} (the YAML SUBSET
 * — see `YamlValue`) carried in `data` (`None` when the
 * page has no fence). `layout` stays for `MarkdownDoc`,
 * the theme, and `notFound` — now DERIVED from the map's
 * `layout` key when it is a string, so those readers keep
 * compiling unchanged. Supersedes the old
 * layout-marker-only model (`spike-decisions.md` §6b was
 * corpus-driven; the CMS vision changed the requirement).
 */
export type Frontmatter = Readonly<{
  layout: Option<SoftStr>;
  description: Option<SoftStr>;
  data: Option<YamlMap>;
}>;

/** The `layout` string of a map, when present as a string. */
const stringField = (
  key: string,
  data: Option<YamlMap>,
): Option<SoftStr> =>
  matchOption<YamlMap, Option<SoftStr>>(
    () => none(),
    (map: YamlMap) =>
      matchOption<
        readonly [SoftStr, YValue],
        Option<SoftStr>
      >(
        () => none(),
        ([, v]: readonly [SoftStr, YValue]) =>
          match(v)(
            [
              yStr$(),
              ({ content }): Option<SoftStr> =>
                some(content),
            ],
            [
              yNum$(),
              (): Option<SoftStr> => none(),
            ],
            [
              yBool$(),
              (): Option<SoftStr> => none(),
            ],
            [
              ySeq$(),
              (): Option<SoftStr> => none(),
            ],
            [
              yMap$(),
              (): Option<SoftStr> => none(),
            ],
            [
              yNone$(),
              (): Option<SoftStr> => none(),
            ],
          ),
      )(
        fromNullable(
          map.find(([k]) => k === key),
        ),
      ),
  )(data);

/**
 * Builds a {@link Frontmatter} from the parsed block
 * (`None` for a fence-less page), deriving `layout`.
 */
export const frontmatter = (
  data: Option<YamlMap>,
): Frontmatter => ({
  data,
  layout: stringField("layout", data),
  description: stringField("description", data),
});

/** Publication flags shared by static page exports and article ingestion. */
export const isPublicPage = (
  frontmatter: Frontmatter,
): boolean =>
  !(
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
    )
  );
