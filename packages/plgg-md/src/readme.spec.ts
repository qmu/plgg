import {
  test,
  check,
  all,
  toEqual,
  okThen,
} from "plgg-test";
import { some } from "plgg";
import { parseFrontmatter } from "plgg-md/Frontmatter/usecase/parseFrontmatter";
import { parseBlocks } from "plgg-md/Block/usecase/parseBlocks";
import {
  heading,
  para,
} from "plgg-md/Block/model/Block";

// Keep in sync with the "Minimal example" in README.md.
const source = [
  "---",
  "layout: home",
  "---",
  "# Hello",
  "",
  "Some text.",
].join("\n");

test("README minimal example: frontmatter then blocks", () =>
  check(
    parseFrontmatter(source),
    okThen((doc) =>
      all([
        check(
          doc.frontmatter.layout,
          toEqual(some("home")),
        ),
        check(
          parseBlocks(doc.body),
          okThen(
            toEqual([
              heading(1, "Hello"),
              para("Some text."),
            ]),
          ),
        ),
      ]),
    ),
  ));
