import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { renderToString } from "plgg-view";
import {
  languageMenu,
  languageMenuCss,
  languageOptionClass,
} from "plggstrap/Component/usecase/languageMenu";

const html = renderToString(
  languageMenu({
    label: "表示言語を選ぶ",
    opens: "up",
    options: [
      {
        label: "日本語",
        href: "/a/",
        current: true,
      },
      {
        label: "English",
        href: "/en/a/",
        current: false,
      },
    ],
  }),
);

test("languageMenu is a native disclosure", () =>
  all([
    check(
      html.startsWith("<details"),
      toBe(true),
    ),
    check(
      html.includes('data-opens="up"'),
      toBe(true),
    ),
    check(
      html.includes(
        'aria-label="表示言語を選ぶ"',
      ),
      toBe(true),
    ),
  ]));

test("languageMenu links each language and marks the current one", () =>
  all([
    check(
      html.includes(
        `<a href="/a/" class="${languageOptionClass}" aria-current="true">日本語</a>`,
      ),
      toBe(true),
    ),
    check(
      html.includes(
        `<a href="/en/a/" class="${languageOptionClass}">English</a>`,
      ),
      toBe(true),
    ),
  ]));

test("languageMenuCss is escape-safe", () =>
  check(
    /[<>&]/.test(languageMenuCss),
    toBe(false),
  ));
