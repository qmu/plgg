import { execFileSync } from "node:child_process";

const check = (
  ...args: ReadonlyArray<string>
): void => {
  execFileSync(
    process.execPath,
    [
      "../../scripts/checkPaneEditions.ts",
      "dist-site",
      "https://plggpress.qmu.co.jp",
      ...args,
    ],
    { stdio: "inherit" },
  );
};

for (const locale of ["ja", "en"]) {
  if (locale === "en") check("--before-en");
  execFileSync(
    process.execPath,
    [
      "bin/plggpress.mjs",
      "build",
      "--config",
      "site/site.config.ts",
      "--contentDir",
      "site/" + locale,
      "--outDir",
      locale === "ja"
        ? "dist-site"
        : "dist-site/en",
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
