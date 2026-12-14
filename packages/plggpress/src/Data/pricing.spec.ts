import { handle } from "plggpress/framework";
import { buildSpecOf } from "plggpress/Press/usecase/appSpecs";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  test,
  check,
  all,
  toBe,
  toEqual,
  toContain,
} from "plgg-test";
import { asPanePage } from "plggstrap";
import { type Result, err, ok, none } from "plgg";
import { build } from "plggpress/build";
import { asSiteConfig } from "plggpress/SiteConfig/model/SiteConfig";
import {
  object,
  compile,
} from "plggpress/Data/schema";
import { conflictingPaneHeader } from "plggpress/Pane/usecase/paneHeaders";

const fixture = join(
  process.cwd(),
  "fixtures/pricing",
);
const read = (file: string) =>
  readFileSync(file, "utf8");
const json = (file: string): unknown =>
  JSON.parse(read(file));
const setup = (base = "/") => {
  const root = mkdtempSync(
    join(tmpdir(), "pricing-"),
  );
  cpSync(fixture, root, { recursive: true });
  const config = asSiteConfig({
    title: "Plans",
    base,
    description: "",
    nav: [],
    sidebar: [],
    social: [],
    dev: { allowedHosts: [] },
    embedders: ["https://partner.example"],
    data: { name: "ai-pricing", schema: "Plan" },
  });
  if (config.__tag === "Err")
    throw Error(config.content.content.message);
  const outDir = join(root, "dist");
  return {
    root,
    outDir,
    configDir: root,
    contentDir: join(root, "site"),
    assetsDir: join(root, "assets"),
    config: config.content,
    base,
  };
};

// Consumer only knows the public wire fields, independent of the build decoder.
const totals = (
  bundle: unknown,
  accounts: readonly (readonly [
    string,
    number,
  ])[],
): Result<Record<string, number>, string> => {
  if (
    !object(bundle) ||
    !Array.isArray(bundle.items)
  )
    return err("missing collection");
  const prices = new Map<
    string,
    {
      currency: string;
      price: number;
      minimum: number;
      flat: boolean;
    }
  >();
  for (const item of bundle.items) {
    if (
      !object(item) ||
      typeof item.id !== "string" ||
      typeof item.currency !== "string" ||
      typeof item.seats !== "number" ||
      typeof item.monthlyPriceMinor !==
        "number" ||
      !Number.isSafeInteger(
        item.monthlyPriceMinor,
      ) ||
      item.monthlyPriceMinor < 0
    )
      return err("unavailable price");
    if (prices.has(item.id))
      return err("duplicate " + item.id);
    prices.set(item.id, {
      currency: item.currency,
      price: item.monthlyPriceMinor,
      minimum: item.seats,
      flat: item.billingUnit === "flat",
    });
  }
  const sums: Record<string, number> = {};
  for (const [id, seats] of accounts) {
    const plan = prices.get(id);
    if (!plan) return err("missing " + id);
    const quantity = plan.flat
      ? 1
      : Math.max(seats, plan.minimum);
    const amount =
      (sums[plan.currency] ?? 0) +
      quantity * plan.price;
    if (!Number.isSafeInteger(amount))
      return err("overflow");
    sums[plan.currency] = amount;
  }
  return ok(sums);
};
test("pricing API, public pages, panes and account totals under a base", async () => {
  const opts = setup("/en/");
  try {
    const built = await build(opts);
    if (built.__tag === "Err")
      throw Error(JSON.stringify(built.content));
    const file = (k: string) =>
      join(opts.outDir, k);
    const bundle = json(
      file("api/data/ai-pricing.json"),
    );
    if (
      !object(bundle) ||
      !Array.isArray(bundle.items)
    )
      throw Error("collection");
    const spec = json(file("api/openapi.json"));
    if (!object(spec) || !object(spec.paths))
      throw Error("paths");
    const paths = spec.paths;
    const keys = [
      "pages/index",
      "pages/method",
      "pages/method/billing",
      "data/ai-pricing",
      ...bundle.items.map((i: unknown) =>
        object(i)
          ? "data/ai-pricing/" + i.id
          : "",
      ),
    ];
    const headers = read(file("_headers"));
    const page = read(
      file("api/pages/method/billing.json"),
    );
    const html = read(
      file("data/ai-pricing/index.html"),
    );
    return all([
      check(
        totals(bundle, [
          ["orbit-pro", 7],
          ["orbit-team", 2],
          ["pine-business", 4],
          ["sora-plus", 2],
        ]),
        toEqual(ok({ USD: 9497, JPY: 15200 })),
      ),
      check(
        totals(bundle, [["missing", 1]]),
        toEqual(err("missing missing")),
      ),
      check(
        totals(
          {
            items: [
              ...bundle.items,
              bundle.items[0],
            ],
          },
          [],
        ),
        toEqual(err("duplicate orbit-pro")),
      ),
      check(bundle.asOf, toBe("2026-12-02")),
      check(
        keys.every((k) =>
          ["json", "md"].every(
            (ext) =>
              existsSync(
                file("api/" + k + "." + ext),
              ) &&
              "/api/" + k + "." + ext in paths,
          ),
        ),
        toBe(true),
      ),
      check(
        ["json", "md"].some((ext) =>
          existsSync(
            file("api/pages/private." + ext),
          ),
        ),
        toBe(false),
      ),
      check(
        read(file("private/index.html")).includes(
          'rel="alternate"',
        ),
        toBe(false),
      ),
      check(
        read(file("api/pages.json")).includes(
          "private",
        ),
        toBe(false),
      ),
      check(
        page.includes("omit-me"),
        toBe(false),
      ),
      check(
        read(
          file("api/pages/method/billing.md"),
        ).trim(),
        toBe("# Billing"),
      ),
      check(
        html,
        toContain("/en/api/data/ai-pricing.md"),
      ),
      check(
        html,
        toContain('rel="service-desc"'),
      ),
      check(
        html,
        toContain(
          "/en/data/ai-pricing/orbit-team/",
        ),
      ),
      check(
        read(file("index.html")),
        toContain("/en/api/data/ai-pricing.md"),
      ),
      check(headers, toContain("/en/api/*.md")),
      check(
        conflictingPaneHeader(
          headers
            .replace(/^[\s\S]*?(?=\/en\/api)/, "")
            .split("/en/assets")[0] ?? "",
        ),
        toBe(""),
      ),
      ...keys
        .filter((k) => k.startsWith("data/"))
        .map((k) =>
          check(
            asPanePage("/en/" + k + "/")(
              json(file(k + "/index.pane.json")),
            ).__tag,
            toBe("Ok"),
          ),
        ),
    ]);
  } finally {
    rmSync(opts.root, {
      recursive: true,
      force: true,
    });
  }
});
test("accumulate file and escaped pointer violations before replacing output", async () => {
  const opts = setup();
  try {
    const first = await build(opts);
    if (first.__tag === "Err")
      throw Error(JSON.stringify(first.content));
    const previous = join(
      opts.outDir,
      "api/data/ai-pricing.json",
    );
    const bytes = read(previous);
    const dir = join(
      opts.root,
      "data/ai-pricing",
    );
    const row = json(join(dir, "orbit-pro.json"));
    if (!object(row)) throw Error("plan");
    writeFileSync(
      join(dir, "other.json"),
      JSON.stringify({
        ...row,
        monthlyPriceMinor: -1,
        asOf: "2026-02-29",
        "x/~": true,
        seats: 3,
        sourceUrl: "ftp://example.test",
      }),
    );
    writeFileSync(
      join(dir, "sora-plus.json"),
      JSON.stringify({
        ...row,
        id: "sora-plus",
        monthlyPriceMinor: 1.1,
      }),
    );
    const result = await build(opts);
    const messages =
      result.__tag === "Err" &&
      result.content.__tag === "DataViolations"
        ? result.content.content
            .map(
              (v) =>
                v.file +
                "#" +
                v.pointer +
                " " +
                v.reason,
            )
            .join("\n")
        : "";
    return all([
      check(read(previous), toBe(bytes)),
      ...[
        "other.json#/id duplicate id orbit-pro",
        "other.json#/id id orbit-pro does not match filename",
        "other.json#/asOf invalid calendar date 2026-02-29",
        "other.json#/monthlyPriceMinor expected integer >= 0, got -1",
        "other.json#/x~1~0 unexpected property",
        "other.json#/sourceUrl expected HTTP",
        "other.json#/seats flat plans",
        "sora-plus.json#/monthlyPriceMinor expected integer, got 1.1",
      ].map((m) =>
        check(
          messages,
          toContain("data/ai-pricing/" + m),
        ),
      ),
    ]);
  } finally {
    rmSync(opts.root, {
      recursive: true,
      force: true,
    });
  }
});
test("reject reserved pane names, static collisions and missing API links", async () => {
  const opts = setup();
  try {
    mkdirSync(opts.outDir);
    const marker = join(opts.outDir, "marker");
    writeFileSync(marker, "ok");
    const source = join(
      opts.contentDir,
      "index.pane.md",
    );
    writeFileSync(source, "# Collision");
    const pane = await build(opts);
    rmSync(source);
    const blocked = join(
      opts.contentDir,
      "method.json",
    );
    mkdirSync(blocked);
    writeFileSync(
      join(blocked, "child.md"),
      "# Child",
    );
    const directory = await build(opts);
    rmSync(blocked, { recursive: true });
    const badLink = join(
      opts.contentDir,
      "broken.md",
    );
    writeFileSync(
      badLink,
      "[missing](/data/ai-pricing/missing/)",
    );
    const broken = await build(opts);
    rmSync(badLink);
    writeFileSync(
      source.replace("index.pane", "check"),
      "[missing](/api/pages/private.md)",
    );
    const missing = await build(opts);
    mkdirSync(opts.assetsDir);
    writeFileSync(
      join(opts.assetsDir, "api"),
      "blocked",
    );
    const collision = await build(opts);
    return all([
      check(read(marker), toBe("ok")),
      check(
        broken.__tag === "Err" &&
          broken.content.__tag === "BrokenLinks",
        toBe(true),
      ),
      ...[
        pane,
        directory,
        missing,
        collision,
      ].map((result) =>
        check(
          result.__tag === "Err" &&
            result.content.__tag ===
              "DataViolations",
          toBe(true),
        ),
      ),
    ]);
  } finally {
    rmSync(opts.root, {
      recursive: true,
      force: true,
    });
  }
});
test("reject unsupported schema semantics", () => {
  const doc = json(
    join(fixture, "data/openapi.json"),
  );
  if (
    !object(doc) ||
    !object(doc.components) ||
    !object(doc.components.schemas) ||
    !object(doc.components.schemas.Plan)
  )
    throw Error("schema");
  const schema = doc.components.schemas.Plan;
  return all(
    [
      { ...doc, jsonSchemaDialect: "other" },
      { ...doc, openapi: "3.0.0" },
      ...[
        { additionalProperties: undefined },
        { oneOf: [] },
        { pattern: "." },
      ].map((extra) => ({
        ...doc,
        components: {
          schemas: {
            Plan: { ...schema, ...extra },
          },
        },
      })),
    ].map((input) =>
      check(
        compile(input, "Plan", "file").__tag,
        toBe("Err"),
      ),
    ),
  );
});

test("a generated record can follow Markdown in a composition", async () => {
  const opts = setup();
  try {
    const spec = buildSpecOf(
      opts.config,
      opts.contentDir,
      "/",
      undefined,
      opts.root,
      opts.assetsDir,
    );
    if (spec.linkCheck.__tag === "None")
      throw Error("link check");
    const ready = await spec.linkCheck.content([
      "/",
    ]);
    if (ready.__tag === "Err")
      throw Error(JSON.stringify(ready));
    const result = await handle(
      spec.router([
        "/",
        ...(spec.extraPaths?.() ?? []),
      ]),
      {
        method: "GET",
        path: "/",
        query: {
          c: "/data/ai-pricing/orbit-team/",
        },
        headers: {},
        params: {},
        body: "",
        bytes: none(),
      },
    );
    return check(
      result.__tag === "Ok"
        ? String(result.content.body)
        : "",
      toContain("https://orbit.example/pricing"),
    );
  } finally {
    rmSync(opts.root, {
      recursive: true,
      force: true,
    });
  }
});

test("revisions ignore object order and excluded pages leave no old API files", async () => {
  const opts = setup();
  try {
    const file = join(
      opts.outDir,
      "api/data/ai-pricing.json",
    );
    const plan = join(
      opts.root,
      "data/ai-pricing/orbit-team.json",
    );
    const item = json(plan);
    if (!object(item)) throw Error("record");
    const revision = async () => {
      const result = await build(opts);
      if (result.__tag === "Err")
        throw Error(JSON.stringify(result));
      const value = json(file);
      return object(value)
        ? value.revision
        : undefined;
    };
    const before = await revision();
    writeFileSync(
      plan,
      JSON.stringify(
        Object.fromEntries(
          Object.entries(item).reverse(),
        ),
      ),
    );
    const flags = [
      "draft: true",
      "hidden: true",
      "private: true",
      "public: false",
      "published: false",
      "visibility: private",
      "status: unpublished",
    ];
    for (const [i, flag] of flags.entries())
      writeFileSync(
        join(
          opts.contentDir,
          i
            ? "hidden-" + i + ".md"
            : "method/billing.md",
        ),
        "---\n" + flag + "\n---\n# Private\n",
      );
    const reordered = await revision();
    writeFileSync(
      plan,
      JSON.stringify({
        ...item,
        monthlyPriceMinor: 2500,
      }),
    );
    const changed = await revision();
    return all([
      check(typeof before, toBe("string")),
      check(before === reordered, toBe(true)),
      check(changed !== before, toBe(true)),
      ...flags.map((_, i) =>
        check(
          ["md", "json"].every(
            (ext) =>
              !existsSync(
                join(
                  opts.outDir,
                  "api/pages",
                  (i
                    ? "hidden-" + i
                    : "method/billing") +
                    "." +
                    ext,
                ),
              ),
          ),
          toBe(true),
        ),
      ),
    ]);
  } finally {
    rmSync(opts.root, {
      recursive: true,
      force: true,
    });
  }
});
