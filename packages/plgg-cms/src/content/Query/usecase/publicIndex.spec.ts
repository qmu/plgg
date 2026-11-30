import { test, check, toBe } from "plgg-test";
import { isErr } from "plgg";
import { publicIndex } from "plgg-cms/content/Query/usecase/publicIndex";
test("an empty database cannot serve public articles", () =>
  check(
    isErr(publicIndex(":memory:", 0)),
    toBe(true),
  ));
