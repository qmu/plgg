import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import { raw } from "plgg-view";
import { btnClass } from "plggstrap";
import { projectPaneNodes } from "plggpress/Pane/usecase/projectPaneNodes";

const project = (source: string): string =>
  JSON.stringify(projectPaneNodes(raw(source)));

test("pane projection decodes text and projects only known attributes", () =>
  check(
    project(
      `<h2 id="a&amp;b" onclick="sideEffect()">A &lt;b&gt;</h2><span class="tok-keyword ${btnClass}" style="color:red">let</span><img src="/painting.png" alt="Art" srcset="/another.png 2x">`,
    ),
    toBe(
      JSON.stringify([
        {
          tag: "group",
          element: "h2",
          anchor: "a&b",
          children: [
            { tag: "text", value: "A <b>" },
          ],
        },
        {
          tag: "group",
          element: "span",
          token: "keyword",
          children: [
            { tag: "text", value: "let" },
          ],
        },
        {
          tag: "illustration",
          alt: "Art",
          href: "/painting.png",
        },
      ]),
    ),
  ));

test("pane projection discards active subtrees and keeps catalog prose and links", () =>
  all([
    check(
      project(
        '<div data-island="plggstrap-page"><x-example><p>Read <a href="/next/" ping="/tracker">next</a></p></x-example><script>{"secret":1}</script><iframe src="/frame"></iframe><svg><text>svg</text></svg><form><p>private</p></form><video>media</video></div>',
      ),
      toBe(
        JSON.stringify([
          {
            tag: "island",
            kind: "catalog",
            children: [
              {
                tag: "group",
                element: "p",
                children: [
                  { tag: "text", value: "Read " },
                  {
                    tag: "link",
                    href: "/next/",
                    children: [
                      {
                        tag: "text",
                        value: "next",
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ]),
      ),
    ),
    check(
      project(
        '<a href="/"> <details><summary>Label</summary>Text</details><img alt="Alt" src="/image"></a>',
      ),
      toBe(
        JSON.stringify([
          {
            tag: "link",
            href: "/",
            children: [
              " ",
              "Label",
              "Text",
              "Alt",
            ].map((value) => ({
              tag: "text",
              value,
            })),
          },
        ]),
      ),
    ),
  ]));
