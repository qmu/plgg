import { none, some } from "plgg";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  test,
  check,
  all,
  okThen,
  toBe,
  toContain,
} from "plgg-test";
import { type SiteConfig } from "plggpress/SiteConfig/model/SiteConfig";
import { type PressOptions } from "plggpress/Press/model/PressOptions";
import { build } from "plggpress/build";

// A GENERIC fixture corpus — no typedoc. A prose home
// landing page (ordinary markdown, qmu.co.jp's model), plus
// two prose pages, one carrying a ```ts fence and a
// ::: tip callout so the emit exercises highlighting and
// callouts end-to-end.
const config: SiteConfig = {
  title: "Fixture Site",
  description: "A generic fixture",
  base: "/plgg/",
  nav: [{ text: "Guide", link: "/guide" }],
  sidebar: [],
  social: [],
  dev: { allowedHosts: [] },
  models: none(),
  rawHtml: none(),
  slugger: none(),
  srcExclude: none(),
  linkIgnore: none(),
  theme: none(),
};

const HOME_MD = [
  "# Welcome to Fixture",
  "",
  "A generic landing page.",
  "",
].join("\n");

const GUIDE_MD = [
  "# Guide",
  "",
  "Some prose with a [link](/concepts/intro.md).",
  "",
  "```ts",
  "const answer: number = 42;",
  "```",
  "",
  "::: tip",
  "Be careful here.",
  ":::",
  "",
].join("\n");

const INTRO_MD = [
  "# Intro",
  "",
  "Concept prose.",
  "",
].join("\n");

// Write the fixture corpus into a fresh temp dir and build
// it into a sibling out dir; returns both the report and
// the emitted files' contents for assertion.
const buildFixture = async (
  site: SiteConfig = config,
  conflictingAsset = "",
) => {
  const root = await mkdtemp(
    join(tmpdir(), "plggpress-"),
  );
  const contentDir = join(root, "content");
  const outDir = join(root, "out");
  await mkdir(join(contentDir, "concepts"), {
    recursive: true,
  });
  await mkdir(join(contentDir, "public"), {
    recursive: true,
  });
  await writeFile(
    join(contentDir, "index.md"),
    HOME_MD,
    "utf8",
  );
  await writeFile(
    join(contentDir, "guide.md"),
    GUIDE_MD,
    "utf8",
  );
  await writeFile(
    join(contentDir, "concepts", "intro.md"),
    INTRO_MD,
    "utf8",
  );
  await writeFile(
    join(contentDir, "public", "robots.txt"),
    "User-agent: *\n",
    "utf8",
  );
  if (conflictingAsset)
    await writeFile(
      join(
        contentDir,
        "public",
        conflictingAsset,
      ),
      "{}",
      "utf8",
    );
  const opts: PressOptions = {
    contentDir,
    outDir,
    assetsDir: join(contentDir, "public"),
    config: site,
    base: site.base,
  };
  const report = await build(opts);
  const read = (
    ...segs: ReadonlyArray<string>
  ): Promise<string> =>
    readFile(join(outDir, ...segs), "utf8");
  return {
    report,
    read,
    clean: () =>
      rm(root, { recursive: true, force: true }),
  };
};

test("only public SSG builds with embedders publish pane JSON", async () => {
  const built = await buildFixture();
  try {
    return check(
      built.report,
      okThen((report) =>
        check(
          report.pages.some((file) =>
            file.endsWith(".pane.json"),
          ),
          toBe(false),
        ),
      ),
    );
  } finally {
    await built.clean();
  }
});

test("joined SSG builds emit a validated locale manifest and unbased page siblings", async () => {
  const output = await buildFixture({
    ...config,
    base: "/en/",
    embedders: some(["https://partner.example"]),
    languages: some([
      {
        code: "en",
        base: "/en/",
        label: "English",
        prompt: "Language",
        homeLabel: some("Home"),
      },
    ]),
    sidebar: [
      {
        text: "Guide",
        items: [
          {
            text: "Guide",
            link: some("/guide/"),
            items: [],
          },
          {
            text: "Demo",
            link: some("/demo.html"),
            kind: some("link"),
            items: [],
          },
        ],
      },
    ],
  });
  try {
    const manifest = await output.read(
      "site.pane.json",
    );
    const guide = await output.read(
      "guide",
      "index.pane.json",
    );
    return all([
      check(output.report.__tag, toBe("Ok")),
      check(manifest, toContain('"base":"/en/"')),
      check(
        manifest,
        toContain('"homeLabel":"Home"'),
      ),
      check(
        manifest,
        toContain('"contentWidth":"fill"'),
      ),
      check(manifest, toContain('"surface":"#')),
      check(
        manifest,
        toContain('"href":"/en/demo.html"'),
      ),
      check(
        guide,
        toContain('"site":"/en/site.pane.json"'),
      ),
      check(
        guide,
        toContain('"route":"/en/guide/"'),
      ),
      check(
        guide,
        toContain('"href":"/en/concepts/intro"'),
      ),
      check(guide, toContain('"tone":"tip"')),
      check(
        guide,
        toContain('"token":"keyword"'),
      ),
      check(
        await output.read("_headers"),
        toContain("/*.pane.json"),
      ),
    ]);
  } finally {
    await output.clean();
  }
});

test("joined SSG builds reject copied files with reserved pane names", async () => {
  const output = await buildFixture(
    {
      ...config,
      embedders: some([
        "https://partner.example",
      ]),
    },
    "site.pane.json",
  );
  try {
    return check(
      output.report.__tag,
      toBe("Err"),
    );
  } finally {
    await output.clean();
  }
});
