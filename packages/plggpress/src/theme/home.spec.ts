import {
  none,
  some,
  isSome,
  type Option,
} from "plgg";
import {
  test,
  check,
  all,
  toBe,
  toContain,
} from "plgg-test";
import {
  yMap,
  yStr,
  type YamlMap,
} from "plgg-md";
import { renderToString } from "plggpress/framework";
import { homeHero } from "plggpress/theme/home";

const map: YamlMap = [
  [
    "hero",
    yMap([
      ["name", yStr("plgg")],
      ["tagline", yStr("One line.")],
    ]),
  ],
  [
    "primary",
    yMap([
      ["label", yStr("Start")],
      ["link", yStr("/start/")],
    ]),
  ],
];
const data: Option<YamlMap> = some(map);

test("homeHero builds a hero for a home page, links on the base", () => {
  const built = homeHero(
    "/en/",
    some("home"),
    data,
  );
  return all([
    check(isSome(built), toBe(true)),
    check(
      isSome(built)
        ? renderToString(built.content)
        : "",
      toContain('href="/en/start/"'),
    ),
  ]);
});

test("homeHero is None for other layouts and bad frontmatter", () =>
  all([
    check(
      isSome(homeHero("/", none(), data)),
      toBe(false),
    ),
    check(
      isSome(homeHero("/", some("sheet"), data)),
      toBe(false),
    ),
    check(
      isSome(
        homeHero("/", some("home"), some([])),
      ),
      toBe(false),
    ),
  ]));
