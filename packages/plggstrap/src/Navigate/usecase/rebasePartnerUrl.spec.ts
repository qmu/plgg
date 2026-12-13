import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import {
  panePageUrlOf,
  rebasePartnerUrl,
} from "plggstrap/Navigate/usecase/rebasePartnerUrl";

const origin = "https://docs.example";
const preview = "http://localhost:4171";
const allow = [origin, preview];
const page = origin + "/en/guide/";
const rebase = (value: string) =>
  rebasePartnerUrl(page, allow, value)?.href;
const file = (value: string) =>
  panePageUrlOf(allow, value)?.file;

test("pane lookup appends the static filename to canonical documentation paths", () =>
  all([
    check(
      file(origin),
      toBe(origin + "/index.pane.json"),
    ),
    check(
      file(origin + "/en/a.b"),
      toBe(origin + "/en/a.b/index.pane.json"),
    ),
    check(
      file(origin + "/%E6%97%A5/"),
      toBe(origin + "/%E6%97%A5/index.pane.json"),
    ),
    check(
      file(preview + "/en/"),
      toBe(preview + "/en/index.pane.json"),
    ),
  ]));

test("pane lookup rejects paths a URL parser could silently reinterpret", () =>
  all([
    ...[
      "/a//b/",
      "/a/../",
      "/%2E%2E/",
      "/a%2Fb/",
      "/a%5Cb/",
      "/a%252Fb/",
      "/%FF/",
      "/%61/",
      "/%",
      "/b?c=d",
      "/b#f",
      "/a\\b/",
      "/a\t/",
    ].map((path) =>
      check(file(origin + path), toBe(undefined)),
    ),
    check(
      file("https://user@docs.example/en/"),
      toBe(undefined),
    ),
    check(
      file("https://other.example/"),
      toBe(undefined),
    ),
    check(
      file("http://localhost:4172/"),
      toBe(undefined),
    ),
  ]));

test("partner links resolve against the page and allow only HTTPS or configured loopback HTTP", () =>
  all([
    check(
      rebase("../next/"),
      toBe(origin + "/en/next/"),
    ),
    check(rebase("#more"), toBe(page + "#more")),
    check(
      rebase("HTTPS://elsewhere.example/docs"),
      toBe("https://elsewhere.example/docs"),
    ),
    check(
      rebase(preview + "/en/"),
      toBe(preview + "/en/"),
    ),
    ...[
      "",
      "//elsewhere.example",
      "\\elsewhere.example",
      "https://name@docs.example",
      "https://@docs.example",
      "https:ambiguous.example",
      "JaVaScRiPt:evil()",
      "data:text/html,x",
      "blob:https://docs.example/id",
      "file:///secret",
      "http://127.0.0.1:4171/",
      "\u0000https://elsewhere.example",
    ].map((target) =>
      check(rebase(target), toBe(undefined)),
    ),
  ]));
