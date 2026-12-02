import { headingAnchor } from "plggmatic";
import { sheetTools } from "plgg-ir-diagram/flowSheet";
import { builtins } from "plggpress/SiteConfig/usecase/diagramFence";
import { renderToString } from "plgg-view";
import {
  test,
  check,
  all,
  toBe,
  okThen,
} from "plgg-test";
import { some, none } from "plgg";
import {
  type MarkdownDoc,
  renderMarkdownWithOptions,
  slugify,
  githubSlugify,
  plainHighlighter,
  identityResolver,
} from "plgg-md";
import { type SiteConfig } from "plggpress/SiteConfig/model/SiteConfig";
import {
  rawHtmlOf,
  sluggerOf,
  pressRenderOptions,
} from "plggpress/SiteConfig/usecase/renderSeams";

/** A base config with the two render knobs left to override. */
const config = (
  overrides: Partial<SiteConfig>,
): SiteConfig => ({
  title: "T",
  description: "D",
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
  ...overrides,
});

test("rawHtmlOf defaults to false, honors Some(true)", () =>
  all([
    check(rawHtmlOf(config({})), toBe(false)),
    check(
      rawHtmlOf(config({ rawHtml: some(true) })),
      toBe(true),
    ),
  ]));

test("sluggerOf defaults to the VitePress slugify", () =>
  check(
    sluggerOf(config({})) === slugify,
    toBe(true),
  ));

test("sluggerOf resolves the github kind to githubSlugify", () =>
  check(
    sluggerOf(
      config({ slugger: some("github") }),
    ) === githubSlugify,
    toBe(true),
  ));

test("sluggerOf resolves an explicit vitepress kind to slugify", () =>
  check(
    sluggerOf(
      config({ slugger: some("vitepress") }),
    ) === slugify,
    toBe(true),
  ));

test("pressRenderOptions folds the config knobs plus the supplied seams", () => {
  const opts = pressRenderOptions(
    config({
      rawHtml: some(true),
      slugger: some("github"),
    }),
    plainHighlighter,
    identityResolver,
  );
  return all([
    check(opts.rawHtml, toBe(true)),
    check(
      opts.slug === githubSlugify,
      toBe(true),
    ),
    check(
      opts.highlighter === plainHighlighter,
      toBe(true),
    ),
    check(
      opts.resolveLink === identityResolver,
      toBe(true),
    ),
  ]);
});

test("the plgg-diagram fence embeds the source and an island with static content", () => {
  const view = pressRenderOptions(
    config({}),
    plainHighlighter,
    identityResolver,
  ).fences?.get("plgg-diagram")?.(
    'diagram d { node a "カート" }',
  );
  const html = view ? renderToString(view) : "";
  return check(
    html.includes('data-island="plgg-diagram"') &&
      html.includes('type="application/json"') &&
      html.includes("カート"),
    toBe(true),
  );
});

test("the flow part shares the sheet registry and renders through unknown tools", () => {
  const warnings: string[] = [];
  const view = pressRenderOptions(
    config({}),
    plainHighlighter,
    identityResolver,
    builtins,
    (message) => warnings.push(message),
  ).fences?.get("plgg-flow")?.(
    "A -> B",
    "plgg-flow fill tools=snap,missing,routes",
  );
  return check(
    builtins.find(
      (part) => part.name === "plgg-flow",
    )?.tools === sheetTools &&
      warnings.join("") ===
        "Unknown plgg-flow tool: missing" &&
      !!view &&
      renderToString(view).includes("flow-board"),
    toBe(true),
  );
});

test("document headings link to their allocated fragments through level four", () =>
  check(
    renderMarkdownWithOptions(
      pressRenderOptions(
        config({}),
        plainHighlighter,
        identityResolver,
      ),
    )(
      [
        "# One",
        "## Same",
        "### Same",
        "#### *Four*",
        "##### Five",
        "###### Six",
      ].join("\n\n"),
    ),
    okThen((doc: MarkdownDoc) => {
      const html = renderToString(doc.body);
      return all([
        ...(
          [
            ["h1", "one", "One"],
            ["h2", "same", "Same"],
            ["h3", "same-1", "Same"],
            ["h4", "four", "<em>Four</em>"],
          ] satisfies ReadonlyArray<
            readonly [string, string, string]
          >
        ).map(([tag, id, title]) =>
          check(
            html.includes(
              `<${tag} id="${id}">${title}${renderToString(headingAnchor(id))}</${tag}>`,
            ),
            toBe(true),
          ),
        ),
        check(
          html.includes(
            '<h5 id="five">Five</h5>',
          ),
          toBe(true),
        ),
        check(
          html.includes('<h6 id="six">Six</h6>'),
          toBe(true),
        ),
      ]);
    }),
  ));
