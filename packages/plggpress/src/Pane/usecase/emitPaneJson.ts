import { createHash } from "node:crypto";
import {
  defect,
  err,
  fromNullable,
  getOr,
  none,
  ok,
  type Defect,
  tryCatch,
  type Option,
  type Result,
  type SoftStr,
} from "plgg";
import {
  asPanePage,
  asPaneSite,
  makePaneUrls,
  paneConstants,
  paneFormatVersion,
  panePageBytes,
  panePageFile,
  paneSiteBytes,
  paneSiteFile,
  type PaneItem,
  type PaneLink,
  type PanePage,
  type PanePager,
  type PaneSite,
} from "plggstrap";
import {
  type SiteConfig,
  type SidebarItem,
} from "plggpress/SiteConfig/model/SiteConfig";
import { href } from "plggpress/Href/usecase/href";
import {
  type PageColumn,
  contentWidthFor,
  sidebarGroupsFor,
  sidebarStyleFor,
} from "plggpress/theme/page";
import {
  homeLabelFor,
  siteLanguage,
  siteLanguages,
} from "plggpress/theme/siteLabels";
import { pagerLinksFor } from "plggpress/theme/pager";
import { resolveTheme } from "plggpress/theme/shell";
import { projectPaneNodes } from "plggpress/Pane/usecase/projectPaneNodes";

type PaneAddress = Readonly<{
  key: SoftStr;
  route: SoftStr;
}>;
type PaneAsset = Readonly<{
  key: SoftStr;
  bytes: Uint8Array;
}>;
type PaneColumn = PageColumn &
  Readonly<{ layout: PanePage["layout"] }>;
const urls = makePaneUrls(paneConstants);

const dir = (value: SoftStr): SoftStr =>
  value.endsWith("/") ? value : value + "/";

export const paneAddressOf = (
  base: SoftStr,
  path: SoftStr,
): Result<PaneAddress, Defect> => {
  const directory = dir(path);
  const parts =
    directory === "/"
      ? []
      : directory.slice(1, -1).split("/");
  const valid =
    path.startsWith("/") &&
    urls.directory(base) &&
    parts.every(
      (part) =>
        part &&
        part !== "." &&
        part !== ".." &&
        !/[\\%?#\p{Cc}\p{Cs}]/u.test(part),
    );
  if (!valid)
    return err(
      defect(
        "Invalid pane output route: " + path,
      ),
    );
  const route =
    base +
    parts
      .map((part) => encodeURIComponent(part))
      .join("/") +
    (parts.length ? "/" : "");
  return urls.directory(route)
    ? ok({
        key: directory.slice(1) + panePageFile,
        route,
      })
    : err(
        defect(
          "Invalid pane output route: " + path,
        ),
      );
};

export const checkPaneAddresses =
  (base: SoftStr) =>
  (
    paths: ReadonlyArray<SoftStr>,
  ): Result<void, Defect> => {
    // A build may run on a filesystem with case folding and normalization.
    const keys = new Set<SoftStr>();
    for (const path of paths) {
      const address = paneAddressOf(base, path);
      if (address.__tag === "Err") return address;
      const key = address.content.key
        .normalize("NFC")
        .toLowerCase();
      if (keys.has(key))
        return err(
          defect(
            "Duplicate pane output: " + path,
          ),
        );
      keys.add(key);
    }
    return ok(undefined);
  };

const paneLink = (
  base: SoftStr,
  kind: PaneLink["kind"],
  text: SoftStr,
  link: SoftStr,
): PaneLink => ({
  text,
  kind,
  href: href(base)(link),
});

const paneItemOf =
  (base: SoftStr) =>
  (item: SidebarItem): PaneItem => ({
    text: item.text,
    kind: getOr<PaneItem["kind"]>("doc")(
      item.kind ?? none(),
    ),
    ...(item.link.__tag === "Some"
      ? { href: href(base)(item.link.content) }
      : {}),
    items: item.items.map(paneItemOf(base)),
  });

export const paneSiteOf = (
  config: SiteConfig,
  base: SoftStr,
): Result<PaneSite, Defect> => {
  const theme = resolveTheme(config);
  const scheme = (name: "light" | "dark") => ({
    palette: Object.fromEntries(
      paneConstants.colors.map((color) => [
        color,
        theme.palette[name][color].content,
      ]),
    ),
    syntax: Object.fromEntries(
      paneConstants.syntaxKinds.map((kind) => [
        kind,
        theme.syntax[name][kind].content,
      ]),
    ),
  });
  const language = siteLanguage(config);
  const lang =
    language.__tag === "Some"
      ? language.content.code
      : "ja";
  const footer = config.footerLink;
  const home = homeLabelFor(config);
  const fields = {
    v: paneFormatVersion,
    base: dir(base),
    lang,
    title: config.title,
    ...(home.__tag === "Some"
      ? { homeLabel: home.content }
      : {}),
    ...(config.tagline?.__tag === "Some"
      ? { tagline: config.tagline.content }
      : {}),
    copyright: getOr(config.title)(
      config.copyright ?? none(),
    ),
    ...(footer?.__tag === "Some"
      ? {
          footerLink: paneLink(
            base,
            "link",
            footer.content.text,
            footer.content.link,
          ),
        }
      : {}),
    nav: config.nav.map((item) =>
      paneLink(base, "doc", item.text, item.link),
    ),
    sidebar: config.sidebar.map((group) => ({
      text: group.text,
      items: group.items.map(paneItemOf(base)),
    })),
    sidebarStyle: sidebarStyleFor(config),
    sidebarGroups: sidebarGroupsFor(config),
    contentWidth: contentWidthFor(config),
    languages: siteLanguages(config).map(
      (item) => ({
        label: item.label,
        code: item.code,
        base: dir(item.base),
        prompt: item.prompt,
        ...(item.homeLabel?.__tag === "Some"
          ? { homeLabel: item.homeLabel.content }
          : {}),
      }),
    ),
    social: config.social.map((item) =>
      paneLink(
        base,
        "link",
        item.icon,
        item.link,
      ),
    ),
    theme: {
      light: scheme("light"),
      dark: scheme("dark"),
    },
  };
  const revision = createHash("sha256")
    .update(JSON.stringify(fields))
    .digest("hex");
  const checked = asPaneSite({
    base: fields.base,
    lang,
    revision,
  })({ ...fields, revision });
  return checked.__tag === "Ok"
    ? checked
    : err(
        defect(
          "Invalid pane manifest for " +
            fields.base,
        ),
      );
};

const panePager = (
  config: SiteConfig,
  base: SoftStr,
  column: PaneColumn,
): Option<PanePager> => {
  const links = pagerLinksFor(
    config,
    base,
    column.route,
  );
  if (
    column.layout === "sheet" ||
    links.__tag === "None"
  )
    return none();
  const { previous, next } = links.content;
  return fromNullable({
    ...(previous.__tag === "Some"
      ? {
          prev: {
            text: previous.content.title,
            href: previous.content.link,
            kind: previous.content.kind,
          },
        }
      : {}),
    ...(next.__tag === "Some"
      ? {
          next: {
            text: next.content.title,
            href: next.content.link,
            kind: next.content.kind,
          },
        }
      : {}),
  });
};

export const panePageOf = (
  config: SiteConfig,
  site: PaneSite,
  address: PaneAddress,
  column: PaneColumn,
): Result<PanePage, Defect> => {
  const hero = column.hero;
  const description = column.description;
  const pager = panePager(
    config,
    site.base,
    column,
  );

  const projection = tryCatch(
    () => ({
      v: paneFormatVersion,
      revision: site.revision,
      site: site.base + paneSiteFile,
      route: address.route,
      lang: site.lang,
      title: column.title,
      ...(description?.__tag === "Some"
        ? { description: description.content }
        : {}),
      layout: column.layout,
      ...(hero?.__tag === "Some"
        ? { hero: projectPaneNodes(hero.content) }
        : {}),
      body: projectPaneNodes(column.body),
      ...(pager.__tag === "Some"
        ? { pager: pager.content }
        : {}),
    }),
    (error: unknown) =>
      defect(
        "Cannot project pane page " +
          address.route,
        error,
      ),
  )(undefined);
  if (projection.__tag === "Err")
    return projection;

  const checked = asPanePage(address.route)(
    projection.content,
  );
  return checked.__tag === "Ok"
    ? checked
    : err(
        defect(
          "Invalid pane page for " +
            address.route,
        ),
      );
};

// The two wire records are already projected and validated. No domain values
// pass through this serializer.
const paneAsset = (
  key: SoftStr,
  max: number,
  record: PaneSite | PanePage,
): Result<PaneAsset, Defect> => {
  const bytes = new TextEncoder().encode(
    JSON.stringify(record),
  );
  return bytes.byteLength <= max
    ? ok({ key, bytes })
    : err(
        defect(
          key +
            " exceeds its pane JSON byte budget (" +
            bytes.byteLength +
            " > " +
            max +
            ")",
        ),
      );
};

export const paneSiteAsset = (
  site: PaneSite,
): Result<PaneAsset, Defect> =>
  paneAsset(paneSiteFile, paneSiteBytes, site);

export const panePageAsset = (
  config: SiteConfig,
  site: PaneSite,
  discoveredPath: SoftStr,
  column: PaneColumn,
): Result<PaneAsset, Defect> => {
  const address = paneAddressOf(
    site.base,
    discoveredPath,
  );
  if (address.__tag === "Err") return address;
  const page = panePageOf(
    config,
    site,
    address.content,
    column,
  );
  return page.__tag === "Err"
    ? page
    : paneAsset(
        address.content.key,
        panePageBytes,
        page.content,
      );
};
