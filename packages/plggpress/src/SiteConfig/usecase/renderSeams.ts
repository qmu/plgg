import { headingAnchor } from "plggmatic";
import { sheetToolNames } from "plgg-ir-diagram/flowSheet";
import {
  builtins,
  islandFence,
  type Part,
} from "plggpress/SiteConfig/usecase/diagramFence";
import { pipe, getOr, matchOption } from "plgg";
import {
  type SlugFn,
  type RenderOptions,
  type Highlighter,
  type LinkResolver,
  slugify,
  githubSlugify,
  defaultHeading,
} from "plgg-md";
import {
  type SiteConfig,
  type SluggerKind,
} from "plggpress/SiteConfig/model/SiteConfig";

/**
 * The configured raw-HTML mode: the site's `rawHtml` flag,
 * defaulting to `false` (the spike default — angle
 * brackets escape as text) when the config omits it, so
 * every existing config renders byte-identically.
 */
export const rawHtmlOf = (
  config: SiteConfig,
): boolean =>
  pipe(config.rawHtml, getOr<boolean>(false));

/** Maps a declared {@link SluggerKind} to its base slugger. */
const slugFnOf = (kind: SluggerKind): SlugFn =>
  kind === "github" ? githubSlugify : slugify;

/**
 * The configured base heading slugger: `githubSlugify` when
 * the site declares `slugger: "github"`, else the
 * VitePress-exact {@link slugify} (the default, so the
 * guide's anchors are unchanged).
 */
export const sluggerOf = (
  config: SiteConfig,
): SlugFn =>
  pipe(
    config.slugger,
    matchOption((): SlugFn => slugify, slugFnOf),
  );

/**
 * Assembles the plgg-md {@link RenderOptions} for a page
 * render from the site config plus the two element-producing
 * seams the caller supplies (`highlighter`, `resolveLink`).
 * This is where the site's `rawHtml` mode and configured
 * base slugger cross into plgg-md.
 *
 * The pinned heading decorator prepends plggmatic's
 * {@link headingAnchor} around every heading with an id
 * (h1-h6), then renders
 * the element with {@link defaultHeading}. A `SiteConfig`
 * is decoded data, and a `HeadingDecorator` is a function,
 * so it has no spelling there. A site that wants numbered
 * headings would need a declared, decodable knob of its own.
 */
export const pressRenderOptions = (
  config: SiteConfig,
  highlighter: Highlighter,
  resolveLink: LinkResolver,
  parts: readonly Part[] = builtins,
  warn?: (message: string) => void,
  used?: Set<Part>,
): RenderOptions => ({
  selectBlocks: (blocks, frontmatter) => {
    if (
      frontmatter.layout.__tag !== "Some" ||
      frontmatter.layout.content !== "sheet"
    )
      return blocks;
    const index = blocks.findIndex((block) => {
      if (
        block.__tag !== "CodeFence" ||
        block.content.lang.__tag !== "Some"
      )
        return false;
      const [name, ...options] =
        block.content.lang.content.split(/\s+/);
      return (
        options.includes("fill") &&
        parts.some((part) => part.name === name)
      );
    });
    if (index < 0 || index === blocks.length - 1)
      return blocks;
    warn?.(
      "Ignoring Markdown after the first fill island",
    );
    return blocks.slice(0, index + 1);
  },
  highlighter,
  fences: new Map(
    parts.map((part) => [
      part.name,
      (code: string, info?: string) => {
        if (part.tools)
          for (const name of sheetToolNames(
            info ?? "",
          ))
            if (!part.tools.has(name))
              warn?.(
                "Unknown plgg-flow tool: " + name,
              );
        used?.add(part);
        return islandFence(part)(code, info);
      },
    ]),
  ),
  resolveLink,
  rawHtml: rawHtmlOf(config),
  slug: sluggerOf(config),
  decorateHeading: (parts) =>
    defaultHeading(
      parts.id !== ""
        ? {
            ...parts,
            children: [
              headingAnchor(
                parts.id,
                parts.children,
              ),
            ],
          }
        : parts,
    ),
});
