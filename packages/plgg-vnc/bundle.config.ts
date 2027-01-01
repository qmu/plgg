// In-house bundler config for plgg-vnc. ESM-only, like
// plggstrap, which the viewer draws with. Three entries
// keep the surfaces apart: the browser client, the viewer
// (the only one that loads plggstrap), and the Node bridge
// (the only one that loads node:*).
export default {
  root: import.meta.dirname,
  rootDir: "src",
  outDir: "dist",
  entries: [
    { name: "index", input: "index.ts" },
    {
      name: "viewerEntry",
      input: "viewerEntry.ts",
    },
    { name: "nodeEntry", input: "nodeEntry.ts" },
  ],
  formats: ["es"],
  fileNamePattern: "[name].js",
  alias: { prefix: "plgg-vnc", srcRoot: "src" },
};
