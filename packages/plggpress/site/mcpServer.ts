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
  name: "plggpress",
  title: "plggpress Docs MCP",
  endpoint: "https://plggpress.qmu.co.jp/mcp",
};
