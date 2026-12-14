# Publishing pricing data

Add one collection to the default export in `site.config.ts`. The example in `packages/plggpress/fixtures/pricing` uses fictional providers.

```ts
data: {
  name: "ai-pricing",
  schema: "Plan",
  openapi: "data/openapi.json",
},
```

The paths start at the configuration directory. Pass that directory as `configDir` to `build`. Keep the data outside the public assets directory. Reserve `/api/` and `/data/` for generated files. Run a static build after editing the data.

## Files and checks

Use OpenAPI 3.1 JSON with `info.title`, `info.version` and one schema under `components.schemas.Plan`. Leave `paths` empty or omit it. Declare `type: object`, `additionalProperties: false`, `properties` and `required`. Fields support strings, safe integers, an enum of the same type, integer minimums and string formats `date` and `uri`. The build rejects unsupported keywords, references and combinators.

Put each plan in `data/ai-pricing/<id>.json`. Use unique lowercase letters and digits separated by single hyphens for IDs and collection names. The ID must match the filename. The limits are 200 plans, 8 KiB per plan and 128 KiB for the schema file.

```json
{
  "id": "orbit-team",
  "provider": "Orbit",
  "name": "Team",
  "monthlyPriceMinor": 2499,
  "currency": "USD",
  "billingUnit": "per-seat",
  "seats": 3,
  "asOf": "2026-12-02",
  "sourceUrl": "https://orbit.example/pricing"
}
```

Require all nine fields. Use `format: date` for the verification date and an HTTP or HTTPS source. A negative or fractional price fails the build. Diagnostics include the filename and a JSON Pointer. Correct the input and rebuild. Validation runs before the previous output is removed.

## Reading prices

Join each connected account to `items` by plan ID in `/api/data/ai-pricing.json`. Count a flat plan once per account and set `seats` to 1. For a per-seat plan multiply the monthly price by the larger of the active seat count and the minimum `seats`. Two active seats on the example plan cost 7,497 cents per month. Sum USD cents and JPY yen separately. Stop on a missing or duplicate ID or unavailable price. Zero means free.

Save the collection's `revision` with the totals. Fetch again and compare before reusing them. This SHA-256 digest covers the JSON array sorted by ID with sorted record keys. It excludes envelope metadata. The collection date is the latest record date. Check each plan's own date for freshness. Keep the response for historical calculations.

## Published files

The table lives at `/data/ai-pricing/`. Append a plan ID and a slash for details. The collection and individual plans have JSON and Markdown versions under `/api/data/`. Read `/api/openapi.json` for concrete URLs and schemas. Paths follow the site base.

`/api/pages.json` lists eligible Markdown pages, including home and sheet layouts. The root maps to `/api/pages/index.json` and `/api/pages/index.md`. Nested paths keep their directories. Markdown omits frontmatter. JSON exposes layout and description from frontmatter. Source exclusions and the CMS visibility fields (`draft`, `private`, `hidden`, `public`, `published`, `visibility`, `status`) apply to both exports. Use `srcExclude` to exclude HTML too.

Enable data on the root edition once. Run `plgg-cms mcp-rows` on the final output and bundle the result with `docsWorker`. The edge tools list collections and record summaries, filter searches by collection and return the full record through `get_article`. The expected count refers to articles only. The data bundle limit is 4 MiB. The SQLite server keeps its article tools.
