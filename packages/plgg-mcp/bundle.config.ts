// The domain and web entries are portable. Only the Node entry reaches stdio.
export default {
  root: import.meta.dirname,
  rootDir: "src",
  outDir: "dist",
  entries: [
    { name: "index", input: "index.ts" },
    { name: "web", input: "entrypoints/web.ts" },
    {
      name: "node",
      input: "entrypoints/node.ts",
    },
  ],
  formats: ["es", "cjs"],
  fileNamePattern: "[name].[format].js",
  alias: {
    prefix: "plgg-mcp",
    srcRoot: "src",
  },
};
