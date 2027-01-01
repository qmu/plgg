// The example page's script, with every package inlined: a
// browser cannot resolve a bare `import "plgg-vnc"`.
import { dirname } from "node:path";

export default {
  target: "app",
  root: dirname(import.meta.dirname),
  rootDir: "example",
  outDir: "example/dist",
  entries: [{ name: "main", input: "main.ts" }],
  formats: ["es"],
  fileNamePattern: "[name].js",
  alias: {
    prefix: "@plgg-vnc/example",
    srcRoot: "example",
  },
};
