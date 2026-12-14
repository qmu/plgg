// The site's public MCP server, in one place: the site
// config's connector panel and the Worker's serverInfo
// both read it, so the two cannot drift. Plain data with
// no imports, so the Worker bundle pulls in nothing else.
// `name` is the lowercase id (tool names, `claude mcp
// add`); `title` is the human display name.
export const mcpServer: Readonly<{
  name: string;
  title: string;
  endpoint: string;
}> = {
  name: "plgg-flow",
  title: "plgg-flow Docs MCP",
  endpoint: "https://plgg-flow.qmu.co.jp/mcp",
};
