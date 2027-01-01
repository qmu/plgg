import {
  attr,
  HostLifecycle,
  key,
} from "plgg-view/Html/model/Attribute";
import { SoftStr, box } from "plgg";
import {
  Html,
  ElementContent,
  LazyContent,
} from "plgg-view/Html/model/Html";
import { Attribute } from "plgg-view/Html/model/Attribute";

/**
 * The general builder — the permissive **escape
 * hatch**. Accepts any children and brands the tag
 * only as `string`, so reach for it when the typed
 * content model below does not fit (custom tags,
 * transparency, and unmodelled content).
 */
export const el = <Msg>(
  tag: SoftStr,
  attributes: ReadonlyArray<Attribute<Msg>>,
  children: ReadonlyArray<Html<Msg>>,
): Html<Msg> =>
  box("Element")({ tag, attributes, children });

/**
 * A content slot — a flow-positioned container for
 * ALREADY-BUILT Html of any tag (a rendered Markdown
 * body, opaque highlighter output). Pins its own tag
 * to `"div"` so the slot is itself valid {@link Flow}
 * content and nests in the typed containers, while
 * accepting the permissive `Html<Msg>` children the
 * content model cannot statically constrain. Unlike
 * {@link el} it keeps a concrete tag brand (so it
 * stays {@link Flow}-assignable); unlike {@link
 * flowEl} it does not narrow its children. Type-sound
 * because {@link ElementContent} already stores
 * children as `ReadonlyArray<Html<Msg>>` — the
 * content-model restriction lives only in the other
 * builders' signatures. This is the typed seam for
 * handing a rendered fragment to the document shell.
 */
export const slot = <Msg>(
  attributes: ReadonlyArray<Attribute<Msg>>,
  children: ReadonlyArray<Html<Msg>>,
): Html<Msg, "div"> =>
  box("Element")<ElementContent<Msg, "div">>({
    tag: "div",
    attributes,
    children,
  });

/**
 * A text leaf. Branded `"#text"` and carrying no
 * `Msg`, so it is usable in any `Html<Msg>` tree
 * and slots into any phrasing/flow position.
 */
export const text = (
  value: SoftStr,
): Html<never, "#text"> => box("Text")({ value });

/**
 * A memoized subtree (Elm's `Html.Lazy.lazy`): builds `Html<Msg, T>` on first
 * use, but a later render whose `arg` is still `===` the previous call's `arg`
 * skips `fn` entirely and reuses the previously rendered subtree untouched —
 * no rebuild, no diff. The producer threads `fn`/`arg` through unevaluated
 * (construction never calls `fn`); only {@link reconcile} forces it, and only
 * when the arg actually changed.
 *
 * `arg` should be the slice of the model the subtree actually depends on
 * (typically unchanged-by-reference across a dispatch that touched a
 * different slice), not the whole `Model` — a `lazy(view, model)` whose `arg`
 * changes on every dispatch never skips anything.
 *
 * ```ts
 * const column = (c: Column): Html<Msg> => div([], c.rows.map(row));
 * const view = (m: Model) => div([], m.columns.map((c) => lazy(column, c)));
 * ```
 *
 * Carries no {@link key} — a list of `lazy(...)` children reconciles by
 * index. Use {@link keyedLazy} for a list that inserts, removes or reorders.
 */
export const lazy = <
  Msg,
  A,
  T extends string = string,
>(
  fn: (arg: A) => Html<Msg, T>,
  arg: A,
): Html<Msg, T> =>
  box("Lazy")<LazyContent<Msg, T>>({
    arg,
    fn,
    messageMaps: [],
    render: () => fn(arg),
  });

/**
 * A {@link lazy} subtree for a keyed list: matched to its old self by `key`,
 * so an item that only moved keeps its DOM and is not drawn again. The element
 * `fn` returns must carry the same {@link key}.
 *
 * ```ts
 * const column = (c: Column): Html<Msg> =>
 *   div([key(c.id)], c.rows.map(row));
 * m.columns.map((c) => keyedLazy(c.id, column, c));
 * ```
 */
export const keyedLazy = <
  Msg,
  A,
  T extends string = string,
>(
  key: SoftStr,
  fn: (arg: A) => Html<Msg, T>,
  arg: A,
): Html<Msg, T> =>
  box("Lazy")<LazyContent<Msg, T>>({
    arg,
    fn,
    key,
    messageMaps: [],
    render: () => fn(arg),
  });

/**
 * A raw-HTML passthrough leaf. Its `html` is emitted
 * VERBATIM by `renderToString` — NOT escaped — so this
 * is the trusted-content seam a pipeline uses to inject
 * author-owned markup (a plgg-md raw HTML block/span).
 * Branded `"#raw"` and carrying no `Msg`, so it slots
 * into any phrasing/flow position exactly like
 * {@link text}. Unlike {@link text} the value is not
 * escaped, so the caller owns the trust decision — the
 * default Markdown path never produces one.
 */
export const raw = (
  html: SoftStr,
): Html<never, "#raw"> => box("Raw")({ html });

/**
 * Phrasing content — the inline level. A child slot
 * typed `Phrasing<Msg>` accepts only these tags
 * (the set of things that may stand where text
 * would).
 */
export type Phrasing<Msg> = Html<
  Msg,
  | "span"
  | "a"
  | "strong"
  | "em"
  | "label"
  | "button"
  | "input"
  | "textarea"
  | "select"
  | "code"
  | "img"
  | "br"
  | "svg"
  | "small"
  | "b"
  | "i"
  | "u"
  | "s"
  | "mark"
  | "time"
  | "abbr"
  | "kbd"
  | "sub"
  | "sup"
  | "output"
  | "wbr"
  | "#text"
  | "#raw"
>;

/**
 * Flow content — the block level, a superset of
 * {@link Phrasing}. `li` is deliberately excluded:
 * it belongs only under `ul`, enforced by
 * {@link ListItem}.
 */
export type Flow<Msg> =
  | Phrasing<Msg>
  | Html<
      Msg,
      | "div"
      | "p"
      | "h1"
      | "h2"
      | "h3"
      | "h4"
      | "h5"
      | "h6"
      | "ul"
      | "ol"
      | "pre"
      | "hr"
      | "blockquote"
      | "nav"
      | "details"
      | "table"
      | "section"
      | "header"
      | "main"
      | "form"
      | "aside"
      | "footer"
      | "article"
      | "figure"
      | "dl"
      | "dialog"
      | "fieldset"
    >;

/**
 * A list item — the only child `ul`/`ol` accept.
 */
export type ListItem<Msg> = Html<Msg, "li">;

/**
 * The content of `pre`: either a single `code`
 * element (the fenced-block shape `pre>code`) or
 * raw text. Per the plggpress spike, a code fence
 * renders as `<pre><code>…</code></pre>` and an
 * unhighlighted block as `<pre>text</pre>`.
 */
export type PreContent<Msg> = Html<
  Msg,
  "code" | "#text"
>;

/**
 * What a `table` accepts directly: row groups
 * (`thead`/`tbody`/`tfoot`), column groups, or bare rows.
 */
export type TableContent<Msg> = Html<
  Msg,
  "thead" | "tbody" | "tfoot" | "colgroup" | "tr"
>;

/**
 * A table row — the only child a row group
 * (`thead`/`tbody`/`tfoot`) or a `tr`-bearing `table`
 * accepts.
 */
export type TableRow<Msg> = Html<Msg, "tr">;

/**
 * A table cell — header (`th`) or data (`td`), the
 * only children a `tr` accepts.
 */
export type TableCell<Msg> = Html<
  Msg,
  "th" | "td"
>;

/**
 * What `details` accepts: its `summary` label plus
 * any {@link Flow} content (the disclosure body).
 */
export type DetailsContent<Msg> =
  | Html<Msg, "summary">
  | Flow<Msg>;

/**
 * What the `html` document root accepts: the `head`
 * and the `body`.
 */
export type DocumentContent<Msg> = Html<
  Msg,
  "head" | "body"
>;

/**
 * What `head` accepts: document metadata —
 * `title`, `meta`, `link`, `style`.
 */
export type HeadContent<Msg> = Html<
  Msg,
  "title" | "meta" | "link" | "style"
>;

/**
 * Exactly one child of tag `T`, for a container
 * that must hold a single specific element. The
 * direct form is a single-value parameter
 * (`(child: Html<Msg, "summary">) => …`); this
 * tuple alias is the array form.
 */
export type One<
  Msg,
  T extends string,
> = readonly [Html<Msg, T>];

/**
 * One or more children of tag `T` (non-empty) — a
 * head-plus-rest tuple, so the empty case is a
 * compile error.
 */
export type NonEmpty<
  Msg,
  T extends string,
> = readonly [
  Html<Msg, T>,
  ...ReadonlyArray<Html<Msg, T>>,
];

/**
 * A flow-content container: brands its own tag and
 * accepts {@link Flow} children. Pins the tag
 * literal through an explicit content type — `box`'s
 * curried call would otherwise widen it to `string`
 * — so the brand survives with no cast.
 */
const flowEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<Flow<Msg>>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/** A flow container with additional context-specific children. */
const flowWithEl =
  <T extends string, Extra extends string>(
    name: T,
  ) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<
      Flow<Msg> | Html<Msg, Extra>
    >,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/** A container restricted to a specific set of child tags. */
const childTagsEl =
  <T extends string, Child extends string>(
    name: T,
  ) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<Html<Msg, Child>>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/**
 * A phrasing-content container — like
 * {@link flowEl} but accepting only
 * {@link Phrasing} children.
 */
const phrasingEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<Phrasing<Msg>>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/**
 * A list container (`ul`/`ol`): accepts only
 * {@link ListItem} children — `ul([], [div(…)])`
 * is a compile error.
 */
const listEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<ListItem<Msg>>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/**
 * A childless element (e.g. `input` or `path`): the empty tuple
 * `readonly []` makes "no children" a type-level
 * guarantee rather than a convention.
 */
const voidEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: readonly [],
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/**
 * A text-only container (`title`/`style`): accepts
 * only {@link text} leaves, so the SSR escaper is
 * the sole gate on its contents.
 */
const textEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<Html<Msg, "#text">>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/**
 * A `pre` container: accepts {@link PreContent} — a
 * `code` child or text — so `pre>code` and a bare
 * `pre` text block are both typed, no `el()` hatch.
 */
const preEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<PreContent<Msg>>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/** A table container for typed column groups, row groups, and rows. */
const tableEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<TableContent<Msg>>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/**
 * A row-group container (`thead`/`tbody`/`tfoot`): accepts
 * only {@link TableRow} children.
 */
const rowGroupEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<TableRow<Msg>>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/**
 * A `tr` container: accepts only {@link TableCell}
 * children (`th`/`td`).
 */
const rowEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<TableCell<Msg>>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/**
 * A `details` container: accepts
 * {@link DetailsContent} — a `summary` label plus
 * {@link Flow} body content.
 */
const detailsEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<DetailsContent<Msg>>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/**
 * The `html` document root: accepts
 * {@link DocumentContent} — `head` and `body`.
 */
const documentEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<DocumentContent<Msg>>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

/**
 * The `head` container: accepts {@link HeadContent}
 * — `title`/`meta`/`link`/`style` metadata.
 */
const headEl =
  <T extends string>(name: T) =>
  <Msg>(
    attributes: ReadonlyArray<Attribute<Msg>>,
    children: ReadonlyArray<HeadContent<Msg>>,
  ): Html<Msg, T> =>
    box("Element")<ElementContent<Msg, T>>({
      tag: name,
      attributes,
      children,
    });

// Flow-content containers.
// A description list can group its terms and descriptions in a div.
export const div = flowWithEl<"div", "dt" | "dd">(
  "div",
);
export const section = flowEl("section");
export const header = flowEl("header");
export const main_ = flowEl("main");
export const form = flowEl("form");
export const li = flowEl("li");
export const a = flowEl("a");

export const blockquote = flowEl("blockquote");
export const nav = flowEl("nav");
export const th = flowEl("th");
export const td = flowEl("td");
export const body = flowEl("body");
export const aside = flowEl("aside");
export const footer = flowEl("footer");
export const article = flowEl("article");
export const figcaption = flowEl("figcaption");
export const dt = flowEl("dt");
export const dd = flowEl("dd");
export const dialog = flowEl("dialog");
export const figure = flowWithEl<
  "figure",
  "figcaption"
>("figure");
export const fieldset = flowWithEl<
  "fieldset",
  "legend"
>("fieldset");
export const dl = childTagsEl<
  "dl",
  "dt" | "dd" | "div"
>("dl");

// Phrasing-content containers.
export const span = phrasingEl("span");
export const strong = phrasingEl("strong");
export const em = phrasingEl("em");
export const label = phrasingEl("label");
export const button = phrasingEl("button");
export const h1 = phrasingEl("h1");
export const h2 = phrasingEl("h2");
export const h3 = phrasingEl("h3");
export const h4 = phrasingEl("h4");
export const h5 = phrasingEl("h5");
export const h6 = phrasingEl("h6");
export const p = phrasingEl("p");
export const code = phrasingEl("code");
export const summary = phrasingEl("summary");
export const small = phrasingEl("small");
export const b = phrasingEl("b");
export const i = phrasingEl("i");
export const u = phrasingEl("u");
export const s = phrasingEl("s");
export const mark = phrasingEl("mark");
export const time = phrasingEl("time");
export const abbr = phrasingEl("abbr");
export const kbd = phrasingEl("kbd");
export const sub = phrasingEl("sub");
export const sup = phrasingEl("sup");
export const output = phrasingEl("output");
export const legend = phrasingEl("legend");

// List containers — only `li` children.
export const ul = listEl("ul");
export const ol = listEl("ol");

// Void elements — no children.
export const input = voidEl("input");
export const img = voidEl("img");
export const br = voidEl("br");
export const wbr = voidEl("wbr");
export const col = voidEl("col");

/** What a `select` accepts: direct or grouped options. */
export type SelectContent<Msg> = Html<
  Msg,
  "option" | "optgroup"
>;

/**
 * A multi-line text control. Text-only content (its
 * value is text), phrasing-level, so it composes in a
 * `form`/`label` exactly like `input`.
 */
export const textarea = textEl("textarea");

/** A dropdown control with direct or grouped options. */
export const select = childTagsEl<
  "select",
  "option" | "optgroup"
>("select");

/** A group of labeled options in a dropdown. */
export const optgroup = childTagsEl<
  "optgroup",
  "option"
>("optgroup");

/** One `select` option. Text-only content (its label). */
export const option = textEl("option");
export const hr = voidEl("hr");
export const meta = voidEl("meta");
export const link = voidEl("link");

// `pre` — a `code` child or text.
export const pre = preEl("pre");

// Table family — typed content-model containers.
export const table = tableEl("table");
export const thead = rowGroupEl("thead");
export const tbody = rowGroupEl("tbody");
export const tfoot = rowGroupEl("tfoot");
export const colgroup = childTagsEl<
  "colgroup",
  "col"
>("colgroup");
export const tr = rowEl("tr");

// Disclosure — `details` holds a `summary` + flow.
export const details = detailsEl("details");

type SvgShape =
  | "path"
  | "circle"
  | "rect"
  | "line"
  | "polyline"
  | "polygon";

type SvgContent =
  | SvgShape
  | "g"
  | "title"
  | "desc"
  | "text"
  | "defs"
  | "linearGradient"
  | "clipPath";

type SvgTextContent =
  | "#text"
  | "tspan"
  | "title"
  | "desc";

// SVG drawings, with shape and resource children scoped to their containers.
export const svg = childTagsEl<"svg", SvgContent>(
  "svg",
);
export const g = childTagsEl<"g", SvgContent>(
  "g",
);
export const path = voidEl("path");
export const circle = voidEl("circle");
export const rect = voidEl("rect");
export const line = voidEl("line");
export const polyline = voidEl("polyline");
export const polygon = voidEl("polygon");
export const svgText = childTagsEl<
  "text",
  SvgTextContent
>("text");
export const tspan = childTagsEl<
  "tspan",
  SvgTextContent
>("tspan");
export const defs = childTagsEl<
  "defs",
  SvgContent
>("defs");
export const linearGradient = childTagsEl<
  "linearGradient",
  "stop" | "title" | "desc"
>("linearGradient");
export const stop = voidEl("stop");
export const clipPath = childTagsEl<
  "clipPath",
  SvgShape | "text" | "title" | "desc"
>("clipPath");
export const desc = textEl("desc");

// Document shell — first-class typed builders.
export const html = documentEl("html");
export const head = headEl("head");
export const title = textEl("title");
export const style = textEl("style");

/** An explicitly keyed external-editor island. The renderer owns the wrapper
 * and its attributes; lifecycle owns ALL children. No raw HTML, child diff,
 * or value synchronization is applied inside it. Keys must be unique among
 * siblings. Reusing a key retains the mounted instance; changing it disposes
 * the old instance. SSR emits an empty div and never calls lifecycle code. */
export const managedHost = <Msg>(
  hostKey: SoftStr,
  attributes: ReadonlyArray<Attribute<Msg>>,
  lifecycle: HostLifecycle<Msg>,
): Html<Msg> =>
  el(
    "div",
    [
      key(hostKey),
      ...attributes,
      box("Host")(lifecycle),
    ],
    [],
  );

/** A scalable SVG drawing surface in logical coordinates. */
export const svgViewport = <Msg>(
  width: number,
  height: number,
  attributes: ReadonlyArray<Attribute<Msg>>,
  children: ReadonlyArray<Html<Msg>>,
): Html<Msg> =>
  el(
    "svg",
    [
      attr("viewBox", `0 0 ${width} ${height}`),
      ...attributes,
    ],
    children,
  );
