// In-house bundler config for plggstrap. ESM-only output:
// the package declares `"type": "module"`, so a `.cjs.js`
// sibling would be mis-read as ESM by Node. The style
// entry's OUTPUT KEY is `styleEntry` (not `style`) so
// `dist/styleEntry.*` cannot case-collide with a future
// `dist/Style/` declaration tree on a case-insensitive
// filesystem; the published `./style` subpath points at
// it. Externals (the plgg family + node:*) are derived
// from package.json, never listed here.
import { readdirSync } from "node:fs";
import { join } from "node:path";

// The areas published as a whole (`plggstrap/<area>`), and
// the areas whose modules are each published alone
// (`plggstrap/<area>/<module>`). Every one is an entry, so
// its file is in dist even when no other entry reaches it.
const areas = [
  "Catalog",
  "Component",
  "Flow",
  "Form",
  "Layout",
  "Navigate",
  "Render",
  "Shell",
];
const singles = ["Component", "Form", "Layout"];
const src = join(import.meta.dirname, "src");
const singleEntries = singles.flatMap((area) =>
  readdirSync(join(src, area, "usecase"))
    .filter(
      (f) =>
        f.endsWith(".ts") &&
        !f.endsWith(".spec.ts"),
    )
    .map((f) => {
      const input = `${area}/usecase/${f}`;
      return {
        name: input.replace(/\.ts$/, ""),
        input,
      };
    }),
);

export default {
  root: import.meta.dirname,
  rootDir: "src",
  outDir: "dist",
  entries: [
    { name: "index", input: "index.ts" },
    {
      name: "styleEntry",
      input: "styleEntry.ts",
    },
    // the strip's logic alone, for a product that draws
    // its own columns — see src/columnsEntry.ts
    {
      name: "columnsEntry",
      input: "columnsEntry.ts",
    },
    // the hook names alone, for a package that draws its
    // own markup — see src/hooksEntry.ts
    {
      name: "hooksEntry",
      input: "hooksEntry.ts",
    },
    ...areas.map((area) => ({
      name: `${area}/index`,
      input: `${area}/index.ts`,
    })),
    ...singleEntries,
  ],
  formats: ["es"],
  // one ES module per source file: a consumer reaches
  // only the files its imports lead to (see README)
  modules: true,
  fileNamePattern: "[name].[format].js",
  alias: {
    prefix: "plggstrap",
    srcRoot: "src",
  },
};
