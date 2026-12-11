import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { some, none } from "plgg";
import { renderToString } from "plgg-view";
import {
  docPager,
  docPagerCss,
} from "plggstrap/Component/usecase/docPager";

const both = renderToString(
  docPager({
    label: "前後のページ",
    previousLabel: "前へ",
    nextLabel: "次へ",
    previous: some({ title: "A", href: "/a/" }),
    next: some({ title: "C", href: "/c/" }),
  }),
);

test("docPager links the pages before and after", () =>
  all([
    check(both.startsWith("<nav"), toBe(true)),
    check(
      both.includes('rel="prev"'),
      toBe(true),
    ),
    check(
      both.includes('rel="next"'),
      toBe(true),
    ),
    check(
      both.indexOf("/a/") < both.indexOf("/c/"),
      toBe(true),
    ),
  ]));

test("docPager leaves out a missing neighbour", () =>
  check(
    renderToString(
      docPager({
        label: "x",
        previousLabel: "p",
        nextLabel: "n",
        previous: none(),
        next: some({ title: "C", href: "/c/" }),
      }),
    ).includes('rel="prev"'),
    toBe(false),
  ));

test("docPagerCss is escape-safe and unrounded", () =>
  all([
    check(/[<>&]/.test(docPagerCss), toBe(false)),
    check(
      docPagerCss.includes("border-radius"),
      toBe(false),
    ),
  ]));
