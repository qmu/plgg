import { test, check, toBe } from "plgg-test";
import {
  article,
  tools,
} from "plgg-cms/content/Schema/publicTools";
test("article schema and read hints are advertised", () =>
  check(
    tools.every(
      (t) => t.annotations.readOnlyHint,
    ) &&
      tools.find((t) => t.name === "get_article")
        ?.outputSchema === article,
    toBe(true),
  ));
