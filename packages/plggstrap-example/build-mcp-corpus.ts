// The guide's pages are drawn by plgg-view, not written
// in markdown. `plgg-cms mcp-rows` reads each page's text
// from the built HTML but finds the pages through a
// markdown tree beside it, so this writes that tree: one
// stub per built page, at the path the page is served
// from. Run after `build-site.ts`; the tree is a build
// output git ignores.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const site = "dist-site";
const corpus = ".mcp-corpus";

// Every page of one edition: `index.html` and each
// `dir/index.html` under the edition's root.
const pagesOf = (
  root: string,
  skip: ReadonlyArray<string>,
): ReadonlyArray<string> => [
  "index",
  ...readdirSync(root, { withFileTypes: true })
    .filter(
      (e) =>
        e.isDirectory() &&
        !skip.includes(e.name) &&
        existsSync(
          join(root, e.name, "index.html"),
        ),
    )
    .map((e) => e.name),
];

const write = (
  root: string,
  out: string,
  skip: ReadonlyArray<string>,
): number => {
  const pages = pagesOf(root, skip);
  mkdirSync(out, { recursive: true });
  pages.forEach((page) =>
    writeFileSync(
      join(out, page + ".md"),
      "# " + page + "\n",
    ),
  );
  return pages.length;
};

rmSync(corpus, { recursive: true, force: true });
console.log(
  JSON.stringify({
    ja: write(site, join(corpus, "ja"), [
      "en",
      "assets",
    ]),
    en: write(
      join(site, "en"),
      join(corpus, "en"),
      ["assets"],
    ),
  }),
);
