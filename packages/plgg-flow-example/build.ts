import {
  mkdirSync,
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
const audits = [
  "wiring-audit.html",
  "layout-audit.html",
].flatMap((name) => {
  const path = join("dist", name);
  return existsSync(path)
    ? [{ path, bytes: readFileSync(path) }]
    : [];
});
const check = (
  ...args: ReadonlyArray<string>
): void => {
  execFileSync(
    process.execPath,
    [
      "../../scripts/checkPaneEditions.ts",
      "dist",
      "https://plgg-flow.qmu.co.jp",
      ...args,
    ],
    { stdio: "inherit" },
  );
};

try {
  for (const locale of ["ja", "en"]) {
    if (locale === "en") check("--before-en");
    execFileSync(
      "plggpress",
      [
        "build",
        "--config",
        "site.config.ts",
        "--contentDir",
        locale === "en"
          ? "markdown-en"
          : "markdown",
        "--outDir",
        locale === "en" ? "dist/en" : "dist",
      ],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          SITE_LOCALE: locale,
        },
      },
    );
  }
  check();
} finally {
  mkdirSync("dist", { recursive: true });
  for (const { path, bytes } of audits)
    writeFileSync(path, bytes);
}
for (const file of readdirSync("markdown", {
  recursive: true,
  encoding: "utf8",
})) {
  if (!file.endsWith(".md")) continue;
  const route =
    "/" +
    file
      .replace(/(?:^|\/)index\.md$/, "")
      .replace(/\.md$/, "/");
  const target = join(
    "dist/markdown",
    route,
    "index.html",
  );
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(
    target,
    `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${route}"><a href="${route}">${route}</a>`,
  );
}
