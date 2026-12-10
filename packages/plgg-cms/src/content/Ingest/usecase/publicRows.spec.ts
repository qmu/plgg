import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, check, toEqual } from "plgg-test";
import { isOk } from "plgg";
import { publicRows } from "plgg-cms/content/Ingest/usecase/buildPublicIndex";

const root = mkdtempSync(
  join(tmpdir(), "plgg-cms-rows-"),
);
const docs = join(root, "docs");
const site = join(root, "site");
const page = (
  name: string,
  markdown: string,
  html: string,
) => {
  mkdirSync(join(site, name), {
    recursive: true,
  });
  mkdirSync(docs, { recursive: true });
  writeFileSync(
    join(docs, name + ".md"),
    markdown,
  );
  writeFileSync(
    join(site, name, "index.html"),
    html,
  );
};
page(
  "article",
  "# Article\n\nText.\n",
  '<div class="vp-doc"><h1>Article</h1><p>Text.</p></div>',
);
page(
  "figure",
  "---\nlayout: sheet\n---\n\n# Figure\n",
  "<main><h1>Figure</h1></main>",
);
page(
  "explicit",
  "---\nlayout: doc\n---\n\n# Explicit\n",
  '<div class="vp-doc"><h1>Explicit</h1><p>Doc.</p></div>',
);

test("publicRows indexes doc pages and passes over other layouts", () => {
  const rows = publicRows(
    [{ docs, mount: "" }],
    site,
    "https://example.test",
    0,
  );
  return check(
    isOk(rows)
      ? rows.content.map((r) => r.path)
      : [],
    toEqual(["/article", "/explicit"]),
  );
});
