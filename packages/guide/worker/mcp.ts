/**
 * The **production** Worker entry: it runs for `/mcp`
 * alone (`assets.run_worker_first` names only that path),
 * so every page is still served straight from `dist/` by
 * the asset layer, exactly as before this script existed.
 *
 * `/mcp` is the guide's public MCP server — anonymous and
 * read-only (plgg-cms `mcp`, see packages/plgg-cms
 * README). It runs behind a Cloudflare Tunnel at
 * `MCP_ORIGIN`; relaying it here keeps the address an
 * agent registers on the guide's own hostname. The
 * request goes through untouched — method, headers
 * (`Origin` included, which the server checks against the
 * guide's origin) and body — and so does the response,
 * streamed.
 *
 * This file sits at the Fetch/Workers vendor boundary
 * and holds no state.
 */

type AssetFetcher = Readonly<{
  fetch: (request: Request) => Promise<Response>;
}>;

type GuideEnv = Readonly<{
  ASSETS: AssetFetcher;
  MCP_ORIGIN: string;
}>;

export default {
  fetch: (
    request: Request,
    env: GuideEnv,
  ): Promise<Response> => {
    const url = new URL(request.url);
    return url.pathname === "/mcp"
      ? fetch(
          new Request(
            env.MCP_ORIGIN + "/mcp" + url.search,
            request,
          ),
        )
      : env.ASSETS.fetch(request);
  },
};
