import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { renderToString } from "plgg-view";
import {
  hero,
  heroCss,
  heroActionPrimaryClass,
} from "plggstrap/Component/usecase/hero";

const html = renderToString(
  hero({
    name: "plgg",
    tagline: "One line.",
    text: ["A paragraph."],
    install: ["npm install plgg"],
    actions: [
      {
        label: "Start",
        href: "/start/",
        primary: true,
      },
      {
        label: "GitHub",
        href: "https://x",
        primary: false,
      },
    ],
  }),
);

test("hero sets the name as the page heading", () =>
  all([
    check(
      html.startsWith("<section"),
      toBe(true),
    ),
    check(
      html.includes(">plgg</h1>"),
      toBe(true),
    ),
    check(html.includes("One line."), toBe(true)),
    check(
      html.includes(
        "<code>npm install plgg</code>",
      ),
      toBe(true),
    ),
  ]));

test("hero marks only the primary action", () =>
  all([
    check(
      html.includes(
        `href="/start/" class="pm-hero-action ${heroActionPrimaryClass}"`,
      ),
      toBe(true),
    ),
    check(
      html.includes(
        'href="https://x" class="pm-hero-action"',
      ),
      toBe(true),
    ),
  ]));

test("hero leaves out what it is not given", () =>
  check(
    renderToString(
      hero({
        name: "n",
        tagline: "t",
        text: [],
        install: [],
        actions: [],
      }),
    ).includes("pm-hero-actions"),
    toBe(false),
  ));

test("heroCss is escape-safe", () =>
  check(/[<>&]/.test(heroCss), toBe(false)));
