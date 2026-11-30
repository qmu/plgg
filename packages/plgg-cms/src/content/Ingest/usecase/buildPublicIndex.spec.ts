import { test, check, toBe } from "plgg-test";
import { isErr } from "plgg";
import { buildPublicIndex } from "plgg-cms/content/Ingest/usecase/buildPublicIndex";
test("rejects an insecure canonical base before opening the index", async () =>
  check(
    isErr(
      await buildPublicIndex(
        "",
        "",
        "",
        "http://example.com",
        1,
      ),
    ),
    toBe(true),
  ));
