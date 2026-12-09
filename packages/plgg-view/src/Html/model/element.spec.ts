import {
  test,
  check,
  all,
  toBe,
  toEqual,
  toHaveLength,
  toContain,
} from "plgg-test";
import {
  el,
  text,
  div,
  svg,
  path,
  button,
  span,
  ul,
  li,
  input,
  lazy,
  small,
  b,
  i,
  u,
  s,
  mark,
  time,
  abbr,
  kbd,
  sub,
  sup,
  output,
  wbr,
  aside,
  footer,
  article,
  figure,
  figcaption,
  dl,
  dt,
  dd,
  dialog,
  fieldset,
  legend,
  table,
  tfoot,
  tr,
  td,
  colgroup,
  col,
  select,
  optgroup,
  option,
  line,
  polyline,
  polygon,
  svgText,
  tspan,
  defs,
  linearGradient,
  stop,
  clipPath,
  desc,
  type Flow,
  type Phrasing,
  type ListItem,
  type One,
  type NonEmpty,
} from "plgg-view/Html/model/element";
import { type Html } from "plgg-view/Html/model/Html";
import {
  class_,
  attr,
} from "plgg-view/Html/model/Attribute";
import { renderToString } from "plgg-view/Html/usecase/renderToString";

test("text builds a Text leaf", () =>
  check(
    text("hello"),
    toEqual({
      __tag: "Text",
      content: { value: "hello" },
    }),
  ));

test("el builds an Element with tag, attributes, children", () => {
  const node = el(
    "section",
    [class_("box")],
    [text("hi")],
  );
  return node.__tag === "Element"
    ? all([
        check(node.content.tag, toBe("section")),
        check(
          node.content.attributes,
          toHaveLength(1),
        ),
        check(
          node.content.children,
          toHaveLength(1),
        ),
      ])
    : check(node.__tag, toBe("Element"));
});

test("tag helpers set the tag name", () => {
  const b = button([], [text("ok")]);
  return all([
    check(div([], []).__tag, toBe("Element")),
    b.__tag === "Element"
      ? check(b.content.tag, toBe("button"))
      : check(b.__tag, toBe("Element")),
  ]);
});

test("ul/li build a list (content-model factories)", () => {
  const list = ul([], [li([], [text("x")])]);
  if (list.__tag !== "Element") {
    return check(list.__tag, toBe("Element"));
  }
  const [item] = list.content.children;
  return all([
    check(list.content.tag, toBe("ul")),
    item && item.__tag === "Element"
      ? check(item.content.tag, toBe("li"))
      : check("not-element", toBe("Element")),
  ]);
});

test("span (phrasing) and input (void) build", () => {
  const inp = input([class_("x")], []);
  return all([
    check(
      span([], [text("i")]).__tag,
      toBe("Element"),
    ),
    inp.__tag === "Element"
      ? all([
          check(inp.content.tag, toBe("input")),
          check(
            inp.content.children,
            toHaveLength(0),
          ),
        ])
      : check(inp.__tag, toBe("Element")),
  ]);
});

// --- type-level checks ----------------------------
// `@ts-expect-error` is banned, so negatives are
// proven as positive boolean assertions: `accept`
// compiles only when its argument resolves to
// `true`. A broken constraint flips the boolean and
// fails the build.

type IsAssignable<A, B> = [A] extends [B]
  ? true
  : false;

type Not<B extends boolean> = B extends true
  ? false
  : true;

const accept = <_Ok extends true>(): void => {};

test("content categories enforce which children fit", () => {
  // Positive — phrasing nests in phrasing and flow.
  accept<
    IsAssignable<
      Html<never, "span">,
      Phrasing<never>
    >
  >();
  accept<
    IsAssignable<Html<never, "span">, Flow<never>>
  >();
  accept<
    IsAssignable<Phrasing<never>, Flow<never>>
  >();
  accept<
    IsAssignable<
      Html<never, "li">,
      ListItem<never>
    >
  >();

  // Negative — wrong kind / wrong level is rejected.
  accept<
    Not<
      IsAssignable<
        Html<never, "div">,
        ListItem<never>
      >
    >
  >();
  accept<
    Not<
      IsAssignable<
        Html<never, "ul">,
        Phrasing<never>
      >
    >
  >();
  accept<
    Not<
      IsAssignable<Html<never, "li">, Flow<never>>
    >
  >();
  // A bare, un-branded component cannot enter a
  // strict slot — it must declare what it is.
  accept<
    Not<
      IsAssignable<Html<never>, ListItem<never>>
    >
  >();

  return check(true, toBe(true));
});

test("cardinality aliases pin arity", () => {
  accept<
    IsAssignable<
      readonly [Html<never, "li">],
      One<never, "li">
    >
  >();
  // exactly-one rejects two
  accept<
    Not<
      IsAssignable<
        readonly [
          Html<never, "li">,
          Html<never, "li">,
        ],
        One<never, "li">
      >
    >
  >();
  // non-empty rejects the empty tuple
  accept<
    Not<
      IsAssignable<
        readonly [],
        NonEmpty<never, "li">
      >
    >
  >();
  return check(true, toBe(true));
});

test("svg holds path drawings; d and viewBox render; color follows currentColor", () => {
  const icon = svg(
    [
      attr("viewBox", "0 0 24 24"),
      attr("fill", "currentColor"),
      attr("aria-hidden", "true"),
      class_("vp-sun"),
    ],
    [
      path(
        [attr("d", "M12 18a6 6 0 1 1 0-12z")],
        [],
      ),
    ],
  );
  const rendered = renderToString(icon);
  return all([
    check(
      rendered,
      toContain('<svg viewBox="0 0 24 24"'),
    ),
    check(
      rendered,
      toContain('fill="currentColor"'),
    ),
    check(
      rendered,
      toContain(
        '<path d="M12 18a6 6 0 1 1 0-12z"></path>',
      ),
    ),
    check(rendered, toContain("</svg>")),
  ]);
});

test("lazy builds a Lazy box without calling its producer", () => {
  let calls = 0;
  const row = (n: number) => {
    calls++;
    return div([], [text(String(n))]);
  };
  const node = lazy(row, 7);
  const a1 = check(node.__tag, toBe("Lazy"));
  if (node.__tag !== "Lazy") {
    return a1;
  }
  const a2 = check(node.content.arg, toBe(7));
  const a3 = check(calls, toBe(0));
  const a4 = check(node.content.fn, toBe(row));
  const resolved = node.content.render();
  return all([
    a1,
    a2,
    a3,
    a4,
    check(calls, toBe(1)),
    check(
      resolved,
      toEqual(div([], [text("7")])),
    ),
  ]);
});

test("inline builders are phrasing content", () =>
  check(
    renderToString(
      span(
        [],
        [
          small(
            [],
            [
              b(
                [],
                [
                  i(
                    [],
                    [
                      u(
                        [],
                        [s([], [text("note")])],
                      ),
                    ],
                  ),
                ],
              ),
            ],
          ),
          mark(
            [],
            [
              time(
                [],
                [
                  abbr(
                    [],
                    [kbd([], [text("UTC")])],
                  ),
                ],
              ),
            ],
          ),
          sub([], [text("1")]),
          sup([], [text("2")]),
          output([], [text("3")]),
          wbr([], []),
        ],
      ),
    ),
    toBe(
      "<span><small><b><i><u><s>note</s></u></i></b></small><mark><time><abbr><kbd>UTC</kbd></abbr></time></mark><sub>1</sub><sup>2</sup><output>3</output><wbr /></span>",
    ),
  ));

test("flow builders preserve native structure and description list groups", () =>
  check(
    renderToString(
      article(
        [],
        [
          aside(
            [],
            [
              figure(
                [],
                [
                  figcaption(
                    [],
                    [text("Source")],
                  ),
                ],
              ),
            ],
          ),
          dialog(
            [],
            [
              fieldset(
                [],
                [legend([], [text("Options")])],
              ),
            ],
          ),
          footer(
            [],
            [
              dl(
                [],
                [
                  div(
                    [],
                    [
                      dt([], [text("Year")]),
                      dd([], [text("2027")]),
                    ],
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    ),
    toBe(
      "<article><aside><figure><figcaption>Source</figcaption></figure></aside><dialog><fieldset><legend>Options</legend></fieldset></dialog><footer><dl><div><dt>Year</dt><dd>2027</dd></div></dl></footer></article>",
    ),
  ));

test("table and select accept only their typed children", () => {
  accept<
    Not<
      IsAssignable<
        Html<never, "td">,
        Parameters<typeof tfoot<never>>[1][number]
      >
    >
  >();
  accept<
    Not<
      IsAssignable<
        Html<never, "option">,
        Parameters<
          typeof colgroup<never>
        >[1][number]
      >
    >
  >();
  accept<
    Not<
      IsAssignable<
        Html<never, "optgroup">,
        Parameters<
          typeof optgroup<never>
        >[1][number]
      >
    >
  >();
  accept<
    Not<
      IsAssignable<
        readonly [Html<never, "#text">],
        Parameters<typeof wbr<never>>[1]
      >
    >
  >();

  return all([
    check(
      renderToString(
        table(
          [],
          [
            colgroup([], [col([], [])]),
            tfoot(
              [],
              [tr([], [td([], [text("Total")])])],
            ),
          ],
        ),
      ),
      toBe(
        "<table><colgroup><col /></colgroup><tfoot><tr><td>Total</td></tr></tfoot></table>",
      ),
    ),
    check(
      renderToString(
        select(
          [],
          [
            optgroup(
              [attr("label", "Team")],
              [option([], [text("Admin")])],
            ),
          ],
        ),
      ),
      toBe(
        '<select><optgroup label="Team"><option>Admin</option></optgroup></select>',
      ),
    ),
  ]);
});

test("SVG drawings preserve element names and constrain child tags", () => {
  accept<
    Not<
      IsAssignable<
        Html<never, "div">,
        Parameters<typeof svg<never>>[1][number]
      >
    >
  >();
  accept<
    Not<
      IsAssignable<
        Html<never, "stop">,
        Parameters<
          typeof svgText<never>
        >[1][number]
      >
    >
  >();

  return check(
    renderToString(
      svg(
        [],
        [
          desc([], [text("A < B")]),
          defs(
            [],
            [
              linearGradient(
                [attr("id", "tone")],
                [stop([attr("offset", "0")], [])],
              ),
              clipPath(
                [attr("id", "area")],
                [polygon([], [])],
              ),
            ],
          ),
          line([], []),
          polyline([], []),
          svgText(
            [],
            [text("A"), tspan([], [text("B")])],
          ),
        ],
      ),
    ),
    toBe(
      '<svg><desc>A &lt; B</desc><defs><linearGradient id="tone"><stop offset="0"></stop></linearGradient><clipPath id="area"><polygon></polygon></clipPath></defs><line></line><polyline></polyline><text>A<tspan>B</tspan></text></svg>',
    ),
  );
});
