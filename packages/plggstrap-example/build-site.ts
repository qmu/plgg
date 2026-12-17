import {
  mkdtempSync,
  rmSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { pagesFor } from "./src/catalog/pages.ts";
import { HOME } from "./src/catalog/address.ts";
import { type Locale } from "./src/catalog/locale.ts";

const out = "dist-site";
const build = (
  locale: Locale,
  destination: string,
) => {
  const content = mkdtempSync(".site-content-");
  try {
    for (const page of pagesFor(locale)) {
      const file =
        page.id === HOME ? "index" : page.id;
      writeFileSync(
        join(content, file + ".md"),
        [
          "# " + page.title,
          "",
          "```plggstrap-page",
          locale + "/" + page.id,
          "```",
          "",
        ].join("\n"),
      );
    }
    execFileSync(
      "plggpress",
      [
        "build",
        "--config",
        "site/site.config.ts",
        "--parts",
        "site/site.parts.ts",
        "--contentDir",
        content,
        "--outDir",
        destination,
      ],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          SITE_LOCALE: locale,
        },
      },
    );
  } finally {
    rmSync(content, {
      recursive: true,
      force: true,
    });
  }
};

const check = (
  ...args: ReadonlyArray<string>
): void => {
  execFileSync(
    process.execPath,
    [
      "../../scripts/checkPaneEditions.ts",
      out,
      "https://plggstrap.qmu.co.jp",
      ...args,
    ],
    { stdio: "inherit" },
  );
};

build("ja", out);
check("--before-en");
build("en", join(out, "en"));
check();
copyFileSync(
  join("site", "header-layout-demo.html"),
  join(out, "header-layout-demo.html"),
);
// Both editions frame the same standalone applications.
for (const name of [
  "demo1",
  "demo3",
  "demo4",
  "forms",
  "reference",
]) {
  for (const file of [
    name + ".html",
    (name === "reference" ? "main" : name) +
      ".js",
  ]) {
    copyFileSync(
      join("dist", file),
      join(out, file),
    );
  }
}
// The colour-scheme demo (demo2) was framed by no guide page
// and is gone; send its old address to the guide's top so a
// crawler or an old link lands on a page that is indexed.
writeFileSync(
  join(out, "_redirects"),
  ["/demo2 / 301", "/demo2.html / 301", ""].join(
    "\n",
  ),
);
