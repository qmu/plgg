import { check, test, toEqual } from "plgg-test";
import { linkHref } from "plgg-ir-diagram/nodeLinks";

test("a node's link reads like a Markdown link on its page", () =>
  check(
    [
      linkHref(
        "./camera.md",
        "https://site.test/guide/gallery",
      ),
      linkHref(
        "../samples/index.md#top",
        "https://site.test/guide/gallery",
      ),
      linkHref(
        "/guide/dsl.md",
        "https://site.test/en/guide/gallery",
        "/en",
      ),
      linkHref(
        "https://plgg.qmu.co.jp/",
        "https://site.test/",
      ),
    ],
    toEqual([
      "https://site.test/guide/camera",
      "https://site.test/samples/#top",
      "https://site.test/en/guide/dsl",
      "https://plgg.qmu.co.jp/",
    ]),
  ));
