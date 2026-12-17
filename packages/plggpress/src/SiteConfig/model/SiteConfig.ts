import {
  object,
  slug,
} from "plggpress/Data/schema";
import {
  type SoftStr,
  type Option,
  type Result,
  type InvalidError,
  asSoftStr,
  asBool,
  asObj,
  forProp,
  forOptionProp,
  asReadonlyArray,
  cast,
  ok,
  err,
  isErr,
  invalidError,
  mapErr,
  pipe,
} from "plgg";
import {
  type Theme,
  plggstrapThemeWithPalette,
} from "plggstrap/style";
import {
  type Appearance,
  asOrigin,
  publicDocumentJoining,
  asAppearance,
} from "plggstrap";
import { type ContentModelBinding } from "plggpress/ContentModel/model/ContentModel";
import { asBindings } from "plggpress/ContentModel/usecase/asContentModel";
import {
  type Pwa,
  type PwaInput,
  asPwa,
} from "plggpress/Pwa/model/Pwa";

/**
 * A top-level navigation entry — the flat `text`/`link`
 * pairs the guide's nav bar renders.
 */
export type NavItem = Readonly<{
  text: SoftStr;
  link: SoftStr;
}>;

/**
 * A single sidebar leaf. `link` is optional (a pure
 * grouping header carries none) and `items` lets the
 * tree nest to arbitrary depth. `kind: "link"` declares
 * a route served by the host site rather than a generated
 * document; it still uses the same navigation row and
 * current-page mark. Omitted kind means `"doc"`.
 */
export type SidebarItem = Readonly<{
  text: SoftStr;
  link: Option<SoftStr>;
  kind?: Option<"doc" | "link">;
  items: ReadonlyArray<SidebarItem>;
}>;

/**
 * A top-level sidebar group: a titled bucket of
 * {@link SidebarItem}s.
 */
export type SidebarGroup = Readonly<{
  text: SoftStr;
  items: ReadonlyArray<SidebarItem>;
}>;

/**
 * A social link shown in the theme chrome (e.g. the
 * GitHub icon).
 */
export type SocialLink = Readonly<{
  icon: SoftStr;
  link: SoftStr;
}>;

/**
 * One language the site is published in: its name in that
 * language, the base path its pages live under (`/`,
 * `/en/`), and how the language switch is announced to a
 * reader of that language. A site built once per language
 * lists every language in each build, so the switch can
 * link each page to the same page in the others. An
 * optional home label names the sidebar's home link when
 * it becomes a drawer, including on single-language sites.
 */
export type Language = Readonly<{
  label: SoftStr;
  base: SoftStr;
  prompt: SoftStr;
  /** Omitted or None keeps the site title at every width. */
  homeLabel?: Option<SoftStr>;
  /** The language's BCP 47 tag (`ja`, `en`), set as the
   * page's `lang` so browsers break and voice it right. */
  code: SoftStr;
}>;

/**
 * Dev-server settings. `allowedHosts` lists the extra
 * Host headers the dev server accepts (the guide sets the
 * Cloudflare tunnel hostname here).
 */
export type DevConfig = Readonly<{
  allowedHosts: ReadonlyArray<SoftStr>;
}>;

/**
 * Which heading-slug algorithm the render boundary uses —
 * declarative DATA (not a raw function), so it stays
 * JSON-validatable and introspectable. `"vitepress"` is
 * the `@mdit-vue/shared`-exact default (the guide's
 * anchors were born on it); `"github"` is the
 * github-slugger/`rehype-slug` scheme a site whose anchor
 * history came from GitHub/Astro opts into. plggpress maps
 * each to the matching plgg-md base slugger.
 */
export type SluggerKind = "vitepress" | "github";

export type DataConfig = Readonly<{
  name: string;
  schema: string;
  openapi?: string;
}>;
const asData = (
  v: unknown,
): Result<DataConfig, InvalidError> => {
  if (
    !object(v) ||
    !slug(v.name) ||
    ["docs", "index", "snapshots"].includes(
      v.name,
    ) ||
    typeof v.schema !== "string" ||
    !/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(
      v.schema,
    ) ||
    ("openapi" in v &&
      typeof v.openapi !== "string") ||
    Object.keys(v).some(
      (k) =>
        !["name", "schema", "openapi"].includes(
          k,
        ),
    )
  )
    return err(
      invalidError({
        message:
          "expected data with collection slug, schema and optional openapi file",
      }),
    );
  return ok({
    name: v.name,
    schema: v.schema,
    ...(typeof v.openapi === "string"
      ? {
          openapi: v.openapi.replace(/^\.\//, ""),
        }
      : {}),
  });
};

/**
 * The single information-architecture contract for the
 * whole facade. Consumed by the theme and the build/dev
 * pipelines, and authored as the guide's `site.config.ts`
 * default export. Pure data — no rendering logic lives
 * here.
 */
export type SiteConfig = Readonly<{
  data?: Option<DataConfig>;
  title: SoftStr;
  description: SoftStr;
  base: SoftStr;
  nav: ReadonlyArray<NavItem>;
  sidebar: ReadonlyArray<SidebarGroup>;
  sidebarStyle?: Option<
    "plain" | "tree" | "numbered"
  >;
  /**
   * `toggle` renders each top-level sidebar group as a
   * disclosure, open only where the current page lives.
   */
  sidebarGroups?: Option<"open" | "toggle">;
  /**
   * Where the appearance toggle and the social links
   * stand: `rail` (the default) is a narrow column of its
   * own at the far right; `sidebar` puts them at the foot
   * of the sidebar, gives the sidebar's head a control
   * that folds the sidebar to a narrow strip, and leaves
   * the strip with no rail column at all.
   */
  controls?: Option<"rail" | "sidebar">;
  /**
   * How wide a page column is: `measure` (the default) is
   * a reading measure; `fill` shares the whole width
   * right of the sidebar among the open pages, so one
   * page fills it and a second halves it.
   */
  contentWidth?: Option<"measure" | "fill">;
  tagline?: Option<string>;
  /** Who the footer names after the ©; the site title when absent. */
  copyright?: Option<string>;
  footerLink?: Option<NavItem>;
  social: ReadonlyArray<SocialLink>;
  /**
   * The languages the site is published in. With two or
   * more, a globe beside the appearance toggle switches
   * the page to the same page in another language. `None`
   * ⇒ no switch.
   */
  languages?: Option<ReadonlyArray<Language>>;
  /**
   * The site's public MCP server. Given, a plug beside
   * the language switch opens its endpoint and the
   * command that registers it. `None` ⇒ no plug.
   */
  mcp?: Option<McpServer>;
  dev: DevConfig;
  // Optional content models (D8) — `None` ⇒ no
  // frontmatter validation, so every existing config
  // remains valid unchanged.
  models: Option<
    ReadonlyArray<ContentModelBinding>
  >;
  // Opt-in raw-HTML passthrough — `None` ⇒ the spike
  // default (angle brackets escape as text), so the guide
  // is byte-identical. `Some(true)` renders recognized
  // HTML blocks/spans verbatim.
  rawHtml: Option<boolean>;
  // Which heading slugger the render boundary uses —
  // `None` ⇒ the VitePress-exact default, so the guide's
  // anchors are unchanged.
  slugger: Option<SluggerKind>;
  // Glob patterns (matched against ROUTES, e.g.
  // `/drafts/**`) whose pages are NOT built — the
  // VitePress `srcExclude` role for drafts, fixtures, and
  // redirect stubs. `None` ⇒ nothing excluded.
  srcExclude: Option<ReadonlyArray<SoftStr>>;
  // Glob patterns of internal link targets the dead-link
  // checker SKIPS — a page linking to an existing non-page
  // file the pure checker cannot see (a download, a
  // co-located data file at an extensionless path). `None`
  // ⇒ nothing ignored.
  linkIgnore: Option<ReadonlyArray<SoftStr>>;
  // Classes whose rules the shared stylesheet keeps
  // though no built page carries them: markup the site
  // adds to its pages after the build (a plggstrap part
  // drawn by a post-process). The build prunes every
  // other unused rule. `None` ⇒ nothing extra is kept.
  keepClasses?: Option<ReadonlyArray<SoftStr>>;
  // Outbound partners name the exact origins that can open in columns.
  // Inbound embedders name who may read the public pane JSON and use
  // the migration bridge. The Worker applies the read policy.
  partners?: Option<ReadonlyArray<SoftStr>>;
  embedders?: Option<ReadonlyArray<SoftStr>>;
  // Explicit iframe permissions (for example, an existing demo or widget).
  // A native reader uses these in addition to 'self'.
  frames?: Option<ReadonlyArray<SoftStr>>;
  // The resolved theme (palette + geometry) the doc site
  // renders through — a validated override layered onto
  // plggstrap's monochrome default. `None` ⇒ the B&W qmu
  // default, so every existing config is unchanged. The
  // config author supplies a `palette` OBJECT (schemes ×
  // color tokens); it is validated through plggstrap's
  // `plggstrapThemeWithPalette` into this `Theme`, naming
  // the offending path (e.g. `dark.danger-border`) on a
  // bad palette rather than silently.
  theme: Option<Theme>;
  /**
   * How the site LOOKS: a plggstrap `Appearance` — type,
   * rules, corners, marks, density, motion. Absent ⇒ the
   * framework's default (monochrome). The palette
   * (`theme`) says what colour each role is; this says
   * which role draws what, and everything else.
   */
  appearance?: Option<Appearance>;
  /**
   * The site as an installable app that reads offline:
   * a manifest, a service worker, and their links in
   * every page. `None` ⇒ a plain site, as before.
   */
  pwa?: Option<Pwa>;
  /**
   * The site's public origin, such as
   * `https://docs.example.com` (https, no path). Given,
   * every page's canonical link is absolute and the build
   * writes a sitemap: each build lists its pages in
   * `sitemap-pages.xml`, and the build at base `/` writes
   * `sitemap.xml` (an index over every language's list)
   * and names it in `robots.txt`. `None` ⇒ canonical links
   * stay root-relative and no sitemap is written.
   */
  url?: Option<SoftStr>;
}>;

/**
 * Boundary caster for a {@link NavItem}.
 */
export const asNavItem = (
  value: unknown,
): Result<NavItem, InvalidError> =>
  cast(
    value,
    asObj,
    forProp("text", asSoftStr),
    forProp("link", asSoftStr),
  );

/**
 * Boundary caster for a {@link SidebarItem}. Recurses
 * through `items` via a deferred self-reference, so the
 * tree validates to any depth without a forward-declared
 * `let`.
 */
export const asSidebarItem = (
  value: unknown,
): Result<SidebarItem, InvalidError> =>
  cast(
    value,
    asObj,
    forProp("text", asSoftStr),
    forOptionProp("link", asSoftStr),
    forOptionProp(
      "kind",
      (
        value: unknown,
      ): Result<"doc" | "link", InvalidError> =>
        value === "doc" || value === "link"
          ? ok(value)
          : err(
              invalidError({
                message:
                  "sidebar item kind must be doc or link",
              }),
            ),
    ),
    forProp(
      "items",
      asReadonlyArray((v: unknown) =>
        asSidebarItem(v),
      ),
    ),
    (item): Result<SidebarItem, InvalidError> =>
      item.kind.__tag === "Some" &&
      item.kind.content === "link" &&
      item.link.__tag === "None"
        ? err(
            invalidError({
              message:
                "sidebar link item requires a link",
            }),
          )
        : ok(item),
  );

/**
 * Boundary caster for a {@link SidebarGroup}.
 */
export const asSidebarGroup = (
  value: unknown,
): Result<SidebarGroup, InvalidError> =>
  cast(
    value,
    asObj,
    forProp("text", asSoftStr),
    forProp(
      "items",
      asReadonlyArray(asSidebarItem),
    ),
  );

/**
 * Boundary caster for a {@link SocialLink}.
 */
export const asSocialLink = (
  value: unknown,
): Result<SocialLink, InvalidError> =>
  cast(
    value,
    asObj,
    forProp("icon", asSoftStr),
    forProp("link", asSoftStr),
  );

/**
 * Boundary caster for a {@link Language}.
 */
export const asLanguage = (
  value: unknown,
): Result<Language, InvalidError> =>
  cast(
    value,
    asObj,
    forProp("label", asSoftStr),
    forProp("base", asSoftStr),
    forProp("prompt", asSoftStr),
    forOptionProp("homeLabel", asSoftStr),
    forProp("code", asSoftStr),
  );

/**
 * The site's public MCP server: the name an agent
 * registers it under, its streamable-HTTP endpoint, and
 * an optional human display name (`title`) — the name a
 * person types for a claude.ai or Claude Desktop custom
 * connector. The lowercase `name` stays the id.
 */
export type McpServer = Readonly<{
  name: SoftStr;
  endpoint: SoftStr;
  title?: Option<SoftStr>;
}>;

/**
 * Boundary caster for an {@link McpServer}: a name, an
 * `https:` endpoint and, when given, a non-empty title,
 * or an {@link InvalidError}.
 */
export const asMcpServer = (
  value: unknown,
): Result<McpServer, InvalidError> =>
  cast(
    value,
    asObj,
    forProp("name", asSoftStr),
    forProp("endpoint", asSoftStr),
    forOptionProp("title", asSoftStr),
    (m) =>
      m.endpoint.startsWith("https://") &&
      /^[a-z0-9-]+$/.test(m.name) &&
      (m.title?.__tag !== "Some" ||
        m.title.content.trim() !== "")
        ? ok(m)
        : err(
            invalidError({
              message:
                "mcp needs a lowercase name, an https endpoint and, if given, a non-empty title",
            }),
          ),
  );

/**
 * Boundary caster for a {@link SluggerKind}: an `unknown`
 * config value validated by exact string match into the
 * closed set, or an {@link InvalidError} — no `as`.
 */
export const asSluggerKind = (
  value: unknown,
): Result<SluggerKind, InvalidError> =>
  value === "vitepress" || value === "github"
    ? ok(value)
    : err(
        invalidError({
          message: `slugger must be 'vitepress' | 'github', got ${JSON.stringify(
            value,
          )}`,
        }),
      );

export { asOrigin } from "plggstrap";

/**
 * Boundary caster for the site's public `url`: the same
 * rule as a joined site's origin, named for this field.
 */
export const asSiteUrl = (
  value: unknown,
): Result<SoftStr, InvalidError> =>
  pipe(
    asOrigin(value),
    mapErr(
      (): InvalidError =>
        invalidError({
          message: `url must be the site's public origin such as 'https://docs.example.com' (https, no path), got ${JSON.stringify(value) ?? typeof value}`,
        }),
    ),
  );

/**
 * Boundary caster for a {@link DevConfig}.
 */
export const asDevConfig = (
  value: unknown,
): Result<DevConfig, InvalidError> =>
  cast(
    value,
    asObj,
    forProp(
      "allowedHosts",
      asReadonlyArray(asSoftStr),
    ),
  );

/**
 * The author-facing shape of a `site.config.ts`: plain
 * `string` (not branded), `ReadonlyArray`, and a genuine
 * optional `?:` wherever the domain {@link SiteConfig}
 * uses `Option` (a sidebar item's `link`). This
 * is what the editor type-checks a config against, giving
 * autocomplete and misspelled/wrong-typed-key errors at
 * *authoring* time — the ergonomics of Vite's
 * `defineConfig` without giving up runtime validation.
 */
export type NavItemInput = Readonly<{
  text: string;
  link: string;
}>;

export type SocialLinkInput = Readonly<{
  icon: string;
  link: string;
}>;

export type LanguageInput = Readonly<{
  label: string;
  base: string;
  prompt: string;
  /** Short drawer label, e.g. "ホーム" or "Home". */
  homeLabel?: string;
  code: string;
}>;

export type SidebarItemInput = Readonly<{
  text: string;
  link?: string;
  /** Host-served route; omitted kind keeps document checks. */
  kind?: "doc" | "link";
  items: ReadonlyArray<SidebarItemInput>;
}>;

export type SidebarGroupInput = Readonly<{
  text: string;
  items: ReadonlyArray<SidebarItemInput>;
}>;

export type DevConfigInput = Readonly<{
  allowedHosts: ReadonlyArray<string>;
}>;

/**
 * The author-facing palette override: each scheme
 * (`light`/`dark`) maps its color tokens to hex strings.
 * Plain `string` hexes for authoring ergonomics — the
 * caster validates every cell through plggstrap's
 * `asPalette` (a bad hex fails naming its path).
 */
export type PaletteInput = Readonly<{
  light: Readonly<Record<string, string>>;
  dark: Readonly<Record<string, string>>;
}>;

export type SiteConfigInput = Readonly<{
  data?: DataConfig;
  title: string;
  description: string;
  base: string;
  nav: ReadonlyArray<NavItemInput>;
  sidebar: ReadonlyArray<SidebarGroupInput>;
  sidebarStyle?: "plain" | "tree" | "numbered";
  sidebarGroups?: "open" | "toggle";
  controls?: "rail" | "sidebar";
  contentWidth?: "measure" | "fill";
  tagline?: string;
  copyright?: string;
  footerLink?: NavItemInput;
  social: ReadonlyArray<SocialLinkInput>;
  languages?: ReadonlyArray<LanguageInput>;
  mcp?: Readonly<{
    name: string;
    endpoint: string;
    title?: string;
  }>;
  dev: DevConfigInput;
  models?: ReadonlyArray<ContentModelBinding>;
  rawHtml?: boolean;
  slugger?: SluggerKind;
  srcExclude?: ReadonlyArray<string>;
  linkIgnore?: ReadonlyArray<string>;
  keepClasses?: ReadonlyArray<string>;
  partners?: ReadonlyArray<string>;
  embedders?: ReadonlyArray<string>;
  frames?: ReadonlyArray<string>;
  // Optional palette override — absent ⇒ the B&W qmu
  // default. Validated into a `Theme` at load.
  theme?: PaletteInput;
  appearance?: Appearance;
  pwa?: PwaInput;
  url?: string;
}>;

/**
 * The public, no-`as` boundary caster: validate an
 * `unknown` value (a loaded config module's default
 * export) into a fully-typed {@link SiteConfig}, or a
 * {@link InvalidError} naming the offending field. This
 * is the one place untrusted config data crosses into
 * the typed core (used by the loader).
 */
export const asSiteConfig = (
  value: unknown,
): Result<SiteConfig, InvalidError> => {
  // two passes: `cast` composes at most twenty steps
  const read = cast(
    value,
    asObj,
    forProp("title", asSoftStr),
    forProp("description", asSoftStr),
    forProp("base", asSoftStr),
    forProp("nav", asReadonlyArray(asNavItem)),
    forProp(
      "sidebar",
      asReadonlyArray(asSidebarGroup),
    ),
    forProp(
      "social",
      asReadonlyArray(asSocialLink),
    ),
    forProp("dev", asDevConfig),
    forOptionProp(
      "sidebarStyle",
      (
        value: unknown,
      ): Result<
        "plain" | "tree" | "numbered",
        InvalidError
      > =>
        value === "plain" ||
        value === "tree" ||
        value === "numbered"
          ? ok(value)
          : err(
              invalidError({
                message:
                  "sidebarStyle must be plain, tree or numbered",
              }),
            ),
    ),
    forOptionProp(
      "controls",
      (
        value: unknown,
      ): Result<
        "rail" | "sidebar",
        InvalidError
      > =>
        value === "rail" || value === "sidebar"
          ? ok(value)
          : err(
              invalidError({
                message:
                  "controls must be rail or sidebar",
              }),
            ),
    ),
    forOptionProp(
      "contentWidth",
      (
        value: unknown,
      ): Result<
        "measure" | "fill",
        InvalidError
      > =>
        value === "measure" || value === "fill"
          ? ok(value)
          : err(
              invalidError({
                message:
                  "contentWidth must be measure or fill",
              }),
            ),
    ),
    forOptionProp(
      "sidebarGroups",
      (
        value: unknown,
      ): Result<
        "open" | "toggle",
        InvalidError
      > =>
        value === "open" || value === "toggle"
          ? ok(value)
          : err(
              invalidError({
                message:
                  "sidebarGroups must be open or toggle",
              }),
            ),
    ),
    forOptionProp("tagline", asSoftStr),
    forOptionProp("footerLink", asNavItem),
    forOptionProp("models", asBindings),
    forOptionProp("rawHtml", asBool),
    forOptionProp("slugger", asSluggerKind),
    forOptionProp(
      "srcExclude",
      asReadonlyArray(asSoftStr),
    ),
    forOptionProp(
      "linkIgnore",
      asReadonlyArray(asSoftStr),
    ),
    // The optional palette override: a `theme` object of
    // schemes × color tokens, validated through plggstrap's
    // `plggstrapThemeWithPalette` into a full `Theme`. A
    // malformed palette fails here naming the path (e.g.
    // `dark.danger-border`); absent ⇒ `None` (the B&W
    // default), so no config edit is forced.
    forOptionProp(
      "theme",
      plggstrapThemeWithPalette,
    ),
  );
  return isErr(read)
    ? err(read.content)
    : cast(
        read.content,
        forOptionProp("data", asData),
        forOptionProp("copyright", asSoftStr),
        forOptionProp(
          "keepClasses",
          asReadonlyArray(asSoftStr),
        ),
        forOptionProp("appearance", asAppearance),
        forOptionProp(
          "languages",
          asReadonlyArray(asLanguage),
        ),
        forOptionProp(
          "partners",
          asReadonlyArray(asOrigin),
        ),
        forOptionProp(
          "embedders",
          asReadonlyArray(asOrigin),
        ),
        forOptionProp(
          "frames",
          asReadonlyArray(asOrigin),
        ),
        forOptionProp("pwa", asPwa),
        forOptionProp("mcp", asMcpServer),
        forOptionProp("url", asSiteUrl),
      );
};

/**
 * The typed authoring façade over {@link asSiteConfig}:
 * takes a statically-checked {@link SiteConfigInput} so a
 * `site.config.ts` is sound in the editor before the CLI
 * runs, and still returns a validated `Result` (a
 * `SiteConfigInput` is assignable to `unknown`, so the
 * delegation needs no `as`).
 */
export const defineSite = (
  input: SiteConfigInput,
): Result<SiteConfig, InvalidError> =>
  asSiteConfig(input);

const origins = (
  list: SiteConfig["partners"],
): readonly string[] =>
  list?.__tag === "Some" ? list.content : [];

export const siteJoining = (config: SiteConfig) =>
  publicDocumentJoining(
    origins(config.partners),
    origins(config.embedders),
    origins(config.frames),
  );
