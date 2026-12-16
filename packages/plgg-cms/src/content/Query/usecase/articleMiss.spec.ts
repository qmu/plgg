import {
  test,
  check,
  toBe,
  toEqual,
} from "plgg-test";
import { isOk, isErr } from "plgg";
import {
  missMessage,
  nearest,
  resolvePath,
} from "plgg-cms/content/Query/usecase/articleMiss";
import {
  memoryIndex,
  type PublicRow,
} from "plgg-cms/content/Query/usecase/memoryIndex";

const row = (
  path: string,
  title: string,
): PublicRow => ({
  collection: "docs",
  path,
  lang: "en",
  url: "https://handbook.test" + path,
  title,
  description: "",
  headings: [title],
  body: title + " body",
});

const rows = [
  row("/en", "Index"),
  row(
    "/en/implementation/coding-standards",
    "Coding Standards (TypeScript)",
  ),
  row(
    "/en/implementation/directory-structure",
    "Standard Directory Structure",
  ),
  row(
    "/en/implementation/command-scripts",
    "Command Scripts for Development Tasks",
  ),
  row(
    "/en/design/sacrificial-architecture",
    "Sacrificial Architecture",
  ),
];

test("a path spelled as a URL, with a slash or a suffix, resolves", () =>
  check(
    [
      "https://handbook.test/en/implementation/coding-standards",
      "en/implementation/coding-standards/",
      "/en/implementation/coding-standards.md",
      "/EN/Implementation/Coding-Standards",
      "/en/implementation/coding-standards?x=1#top",
    ].map((p) => resolvePath(p, rows)?.path),
    toEqual(
      Array(5).fill(
        "/en/implementation/coding-standards",
      ),
    ),
  ));

test("a malformed escape does not throw", () =>
  check(
    resolvePath("/en/%E0%A4%A", rows),
    toBe(undefined),
  ));

test("a guessed path lists the nearest real paths", () =>
  check(
    nearest(
      "/en/implementation/standard-directory-structure",
      rows,
    ).map((c) => c.path)[0],
    toBe(
      "/en/implementation/directory-structure",
    ),
  ));

test("a title-shaped guess finds the article it names", () =>
  check(
    nearest(
      "/en/implementation/coding-standards-typescript",
      rows,
    ).map((c) => c.path)[0],
    toBe("/en/implementation/coding-standards"),
  ));

test("the miss message says where paths come from", () => {
  const message = missMessage(
    "/en/implementation/typescript",
    rows,
  );
  return check(
    message.includes("search_content") &&
      message.includes(
        "/en/implementation/coding-standards (Coding Standards (TypeScript))",
      ),
    toBe(true),
  );
});

test("get_article resolves a near spelling and guides a miss", () => {
  const invoke = memoryIndex(rows);
  const hit = invoke("get_article", {
    collection: "docs",
    path: "en/implementation/command-scripts/",
  });
  const miss = invoke("get_article", {
    collection: "docs",
    path: "/en/implementation/standard-directory-structure",
  });
  return check(
    [
      isOk(hit),
      isErr(miss) &&
        miss.content.includes(
          "/en/implementation/directory-structure",
        ),
    ],
    toEqual([true, true]),
  );
});

test("a record whose id is index is found as /index", () =>
  check(
    resolvePath("index", [
      { path: "/", title: "Root" },
      { path: "/index", title: "Index record" },
    ])?.title,
    toBe("Index record"),
  ));

test("a doubled leading slash does not read a host", () =>
  check(
    resolvePath("//en/guide", [
      { path: "/guide", title: "Root guide" },
      {
        path: "/en/guide",
        title: "English guide",
      },
    ])?.title,
    toBe("English guide"),
  ));
