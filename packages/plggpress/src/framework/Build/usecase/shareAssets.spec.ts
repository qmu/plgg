import {
  test,
  check,
  toBe,
  all,
} from "plgg-test";
import {
  pruneCss,
  minifyCss,
  shareAssets,
  tokensOf,
} from "plggpress/framework/Build/usecase/shareAssets";

test("pruneCss drops rules naming only unused classes and keeps the rest", () =>
  check(
    pruneCss(
      ":root{--a:1}.used{color:red}.gone{color:blue}.used,.gone{margin:0}@media (min-width:1px){.gone{x:1}.used{y:1}}@keyframes k{from{opacity:0}}",
      new Set(["used"]),
    ),
    toBe(
      ":root{--a:1}.used{color:red}.used{margin:0}@media (min-width:1px){.used{y:1}}@keyframes k{from{opacity:0}}",
    ),
  ));

test("a class a script builds from the prefix counts as used by its tail", () =>
  check(
    pruneCss(
      ".kit-sidebar-toggle{a:1}.kit-other{b:1}",
      tokensOf([
        't.className = p + "-sidebar-toggle";',
      ]),
    ),
    toBe(".kit-sidebar-toggle{a:1}"),
  ));

test("a class a hook names without its prefix's dash counts as used", () =>
  check(
    pruneCss(
      ".kit-btn-corner{a:1}.kit-other{b:1}",
      tokensOf(['const c = hook("btn-corner");']),
    ),
    toBe(".kit-btn-corner{a:1}"),
  ));

test("minifyCss removes line breaks and spaces beside braces, keeping strings", () =>
  check(
    minifyCss(
      '.a {\n  content: "x  y";\n  color: red;\n}\n.b .c { margin: 0 }',
    ),
    toBe(
      '.a{content: "x  y";color: red;}.b .c{margin: 0}',
    ),
  ));

const page = (body: string) =>
  '<html><head><style data-shared-sheet="">.x{a:1}.y{b:1}</style></head><body><p class="x"></p><script>' +
  "a".repeat(600) +
  "</script>" +
  body +
  "</body></html>";

const shared = shareAssets(
  [
    { file: "a.html", html: page("") },
    {
      file: "b/index.html",
      html: page("<i></i>"),
    },
  ],
  [],
  "/en/",
);

test("shareAssets links one pruned sheet and one script file from every page", () =>
  all([
    check(shared.assets.length, toBe(2)),
    check(
      shared.assets.find((a) =>
        a.file.endsWith(".css"),
      )?.body,
      toBe(".x{a:1}"),
    ),
    check(
      shared.pages.every(
        (p) =>
          /<link rel="stylesheet" href="\/en\/assets\/pm\.[0-9a-f]{16}\.css">/.test(
            p.html,
          ) &&
          /<script src="\/en\/assets\/pm\.[0-9a-f]{16}\.js"><\/script>/.test(
            p.html,
          ),
      ),
      toBe(true),
    ),
  ]));

test("minifyCss drops comments, so a quote in their prose opens no string", () =>
  check(
    minifyCss(
      "/* the children's line */\n.a { color: red }\n.b { margin: 0 }",
    ),
    toBe(".a{color: red}.b{margin: 0}"),
  ));

test("pruneCss reads a comment's apostrophe as prose, keeping the rules after it", () =>
  check(
    pruneCss(
      "/* the children's line */.a{x:1}.gone{y:1}.b{content:'/* kept */'}",
      new Set(["a", "b"]),
    ),
    toBe(".a{x:1}.b{content:'/* kept */'}"),
  ));

test("a class inside :is() is one choice, so the rule stays for the others", () =>
  check(
    pruneCss(
      ".g :is(.used,.gone){x:1}.gone :is(.used){y:1}",
      new Set(["g", "used"]),
    ),
    toBe(".g :is(.used,.gone){x:1}"),
  ));

test("a kept class keeps its rules though no page carries it", () =>
  check(
    shareAssets(
      [{ file: "a.html", html: page("") }],
      [],
      "/",
      ["y"],
    ).assets.find((a) => a.file.endsWith(".css"))
      ?.body,
    toBe(".x{a:1}.y{b:1}"),
  ));
