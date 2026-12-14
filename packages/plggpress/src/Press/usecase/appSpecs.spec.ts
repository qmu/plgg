import { type DataViolations } from "plggpress/Data/schema";
import {
  mkdtemp,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type Assertion,
  test,
  check,
  all,
  okThen,
  errThen,
  toBe,
  toEqual,
  shouldBeOk,
} from "plgg-test";
import {
  type SoftStr,
  type Defect,
  type PromisedResult,
  type InvalidError,
  none,
  some,
  err,
  matchOption,
  matchResult,
  pipe,
} from "plgg";
import {
  type HttpRequest,
  type HttpResponse,
  handle,
} from "plggpress/framework";
import {
  type SiteConfig,
  defineSite,
} from "plggpress/SiteConfig/model/SiteConfig";
import { type BrokenLinks } from "plggpress/CheckLinks/model/CheckLinks";
import { type ModelViolations } from "plggpress/ContentModel/model/ModelViolation";
import { buildSpecOf } from "plggpress/Press/usecase/appSpecs";

const config: SiteConfig = {
  title: "S",
  description: "d",
  base: "/",
  nav: [],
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

const req = (path: string): HttpRequest => ({
  method: "GET",
  path,
  query: {},
  headers: {},
  params: {},
  body: "",
  bytes: none(),
});

// A fixture corpus: a healthy page linking to itself and
// a page carrying a broken internal link.
const root = await mkdtemp(
  join(tmpdir(), "plggpress-appspecs-"),
);
await writeFile(
  join(root, "index.md"),
  "# Home\n\n[self](/)\n",
  "utf8",
);
await writeFile(
  join(root, "broken.md"),
  "# Broken\n\n[gone](/nope/)\n",
  "utf8",
);
await writeFile(
  join(root, "company.md"),
  "# Company\n\n[About](/about)\n\n[Contact](/contact/#form)\n\n[Download](/download)\n",
  "utf8",
);
await writeFile(
  join(root, "missing.md"),
  "# Missing\n\n[Document](/missing-doc)\n\n[Child](/contact/child)\n",
  "utf8",
);

const spec = buildSpecOf(config, root, "/");

/**
 * The sentinel a missing link check surfaces as — a spec
 * failure distinct from any real check outcome.
 */
type LinkCheckMissing = Readonly<{
  __tag: "LinkCheckMissing";
}>;

/**
 * Run the spec's optional link check over `paths` — the
 * `None` branch is a spec failure, surfaced as the
 * {@link LinkCheckMissing} sentinel `Err`.
 */
const runLinkCheck = (
  paths: ReadonlyArray<SoftStr>,
  target = spec,
): PromisedResult<
  unknown,
  | Defect
  | BrokenLinks
  | ModelViolations
  | DataViolations
  | LinkCheckMissing
> =>
  matchOption(
    (): PromisedResult<
      unknown,
      | Defect
      | BrokenLinks
      | ModelViolations
      | DataViolations
      | LinkCheckMissing
    > =>
      Promise.resolve(
        err({ __tag: "LinkCheckMissing" }),
      ),
    (
      run: (
        paths: ReadonlyArray<SoftStr>,
      ) => PromisedResult<
        unknown,
        | Defect
        | BrokenLinks
        | ModelViolations
        | DataViolations
      >,
    ): PromisedResult<
      unknown,
      | Defect
      | BrokenLinks
      | ModelViolations
      | DataViolations
      | LinkCheckMissing
    > => run(paths),
  )(target.linkCheck);

test("buildSpecOf.router serves a discovered route through the press render path", async () =>
  check(
    await handle(spec.router(["/"]), req("/")),
    okThen((res: HttpResponse) =>
      toBe(200)(res.status.content),
    ),
  ));

test("buildSpecOf carries the rendered theme 404 body", () =>
  all([
    check(
      spec.notFoundHtml.includes(
        "Page not found",
      ),
      toBe(true),
    ),
    check(
      spec.notFoundHtml.includes("<!doctype"),
      toBe(true),
    ),
  ]));

test("buildSpecOf.linkCheck passes a healthy corpus", async () =>
  check(
    await runLinkCheck(["/"]),
    okThen(() => toBe(true)(true)),
  ));

test("buildSpecOf.linkCheck fails the build on a broken internal link", async () =>
  check(
    await runLinkCheck(["/", "/broken/"]),
    errThen((e: { __tag: string }) =>
      toBe("BrokenLinks")(e.__tag),
    ),
  ));

test("decoded host routes pass the build check without hiding missing documents or child routes", async () =>
  all(
    await Promise.all(
      ["/", "/en/"].map((base) =>
        pipe(
          defineSite({
            title: "Company",
            description: "Company site",
            base,
            nav: [],
            sidebar: [
              {
                text: "Company",
                items: [
                  {
                    text: "About",
                    link: "/about",
                    kind: "link",
                    items: [
                      {
                        text: "Contact",
                        link: "/contact",
                        kind: "link",
                        items: [],
                      },
                      {
                        text: "Missing document",
                        link: "/missing-doc",
                        items: [],
                      },
                    ],
                  },
                ],
              },
            ],
            social: [],
            dev: { allowedHosts: [] },
            linkIgnore: [base + "download"],
          }),
          // Decode through the public boundary before using
          // the build declaration, just like the config loader.
          matchResult(
            async (
              error: InvalidError,
            ): Promise<Assertion> =>
              check(err(error), shouldBeOk()),
            async (
              site: SiteConfig,
            ): Promise<Assertion> => {
              const target = buildSpecOf(
                site,
                root,
                base,
              );
              return all([
                check(
                  await runLinkCheck(
                    ["/company/"],
                    target,
                  ),
                  shouldBeOk(),
                ),
                check(
                  await runLinkCheck(
                    ["/company/", "/missing/"],
                    target,
                  ),
                  errThen((error) =>
                    error.__tag === "BrokenLinks"
                      ? toEqual([
                          base + "missing-doc",
                          base + "contact/child",
                        ])(
                          error.content.broken.map(
                            (link) => link.href,
                          ),
                        )
                      : toBe("BrokenLinks")(
                          error.__tag,
                        ),
                  ),
                ),
                check(
                  await handle(
                    target.router(["/company/"]),
                    req("/contact"),
                  ),
                  errThen((error) =>
                    toBe("NotFound")(error.__tag),
                  ),
                ),
              ]);
            },
          ),
        ),
      ),
    ),
  ));

test("only embedders produce the ordered site-wide header", () =>
  all([
    check(
      spec.generatedAssets?.has("_headers"),
      toBe(false),
    ),
    check(
      new TextDecoder().decode(
        buildSpecOf(
          {
            ...config,
            embedders: some([
              "https://b.test",
              "https://a.test",
            ]),
          },
          root,
          "/",
        ).generatedAssets?.get("_headers"),
      ),
      toBe(
        "/*\n  Content-Security-Policy: frame-ancestors 'self' https://b.test https://a.test\n\n" +
          "/*.pane.json\n" +
          "  Cache-Control: private, no-cache\n" +
          "  X-Content-Type-Options: nosniff\n" +
          "  X-Robots-Tag: noindex\n" +
          "  Vary: Origin\n",
      ),
    ),
  ]));
