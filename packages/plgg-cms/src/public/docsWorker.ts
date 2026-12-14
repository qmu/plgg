import {
  isPaneAssetPath,
  paneAssetFetch,
  type AssetFetcher,
} from "plgg-cms/public/paneAssetFetch";
import {
  edgeMcp,
  type PublicRow,
} from "plgg-cms/public/edgeServer";

/**
 * Whether a bundled value is one published row: the
 * build writes `mcp-rows.json` and the Worker imports it
 * as `unknown`, so each row is checked before use.
 */
export const isPublicRow = (
  value: unknown,
): value is PublicRow =>
  typeof value === "object" &&
  value !== null &&
  "collection" in value &&
  value.collection === "docs" &&
  "path" in value &&
  typeof value.path === "string" &&
  "lang" in value &&
  (value.lang === "ja" || value.lang === "en") &&
  "url" in value &&
  typeof value.url === "string" &&
  "title" in value &&
  typeof value.title === "string" &&
  "description" in value &&
  typeof value.description === "string" &&
  "headings" in value &&
  Array.isArray(value.headings) &&
  "body" in value &&
  typeof value.body === "string";

/** The rows among a bundled value; anything else is dropped. */
export const publicRowsOf = (
  bundled: unknown,
): ReadonlyArray<PublicRow> =>
  Array.isArray(bundled)
    ? bundled.filter(isPublicRow)
    : [];

/** What a documentation site's Worker needs to know. */
export type DocsWorkerConfig = Readonly<{
  name: string;
  /** The MCP server's human display name. */
  title?: string;
  origin: string;
  rows: unknown;
  embedders?: ReadonlyArray<string>;
}>;

/**
 * A documentation site's whole Worker: `/mcp` is its
 * public, anonymous, read-only MCP server over the rows
 * the build bundled, and every other path is the static
 * site from the asset layer. A site's entry is this one
 * call, so every plggpress site serves MCP the same way.
 */
export const docsWorker = (
  config: DocsWorkerConfig,
) => {
  const mcp = edgeMcp({
    rows: publicRowsOf(config.rows),
    origins: [config.origin],
    name: config.name,
    ...(config.title === undefined
      ? {}
      : { title: config.title }),
  });
  return {
    fetch: (
      request: Request,
      env: Readonly<{ ASSETS: AssetFetcher }>,
    ): Promise<Response> => {
      const path = new URL(request.url).pathname;
      return path === "/mcp"
        ? mcp(request)
        : isPaneAssetPath(path)
          ? paneAssetFetch(
              config.embedders ?? [],
              env.ASSETS,
            )(request)
          : env.ASSETS.fetch(request);
    },
  };
};
