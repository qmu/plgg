import { asSkillBundle } from "plgg-mcp";
import {
  publicBundleOf,
  isPublicRow,
} from "plgg-cms/public/dataBundle";
export { isPublicRow };
import {
  isPaneAssetPath,
  paneAssetFetch,
  type AssetFetcher,
} from "plgg-cms/public/paneAssetFetch";
import {
  edgeMcp,
  type PublicRow,
} from "plgg-cms/public/edgeServer";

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
  skills?: unknown;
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
  const bundle = publicBundleOf(config.rows);
  const skills = asSkillBundle(
    config.skills === undefined
      ? []
      : config.skills,
  );
  const mcp =
    bundle.__tag === "Err" ||
    skills.__tag === "Err"
      ? () =>
          Promise.resolve(
            new Response(
              bundle.__tag === "Err"
                ? "Invalid public bundle"
                : "Invalid skill bundle",
              { status: 500 },
            ),
          )
      : edgeMcp({
          ...(bundle.content.collections.length
            ? { bundle: bundle.content }
            : {}),
          rows: bundle.content.rows.filter(
            isPublicRow,
          ),
          skills: skills.content,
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
