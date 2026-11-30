import {
  parse,
  type DefaultTreeAdapterTypes,
} from "parse5";
import {
  err,
  ok,
  fromNullable,
  getOr,
  pipe,
} from "plgg";
type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;
const attr = (node: Element, name: string) =>
  pipe(
    fromNullable(
      node.attrs.find((a) => a.name === name)
        ?.value,
    ),
    getOr(""),
  );
const hidden = (n: Element) =>
  [
    "script",
    "style",
    "template",
    "noscript",
    "iframe",
  ].includes(n.tagName) ||
  n.attrs.some((a) => a.name === "hidden") ||
  attr(n, "aria-hidden") === "true" ||
  /display\s*:\s*none|visibility\s*:\s*hidden/i.test(
    attr(n, "style"),
  );
const children = (n: Node) =>
  "childNodes" in n ? n.childNodes : [];
const elements = (n: Node): Element[] =>
  "tagName" in n && hidden(n)
    ? []
    : [
        ...("tagName" in n ? [n] : []),
        ...children(n).flatMap(elements),
      ];
const visible = (n: Node): string =>
  "value" in n
    ? n.value
    : "tagName" in n && hidden(n)
      ? ""
      : children(n).map(visible).join("") +
        ("tagName" in n &&
        /^(p|li|div|h[1-6]|br|pre|tr)$/.test(
          n.tagName,
        )
          ? "\n"
          : "");
export const renderedArticle = (html: string) => {
  const document = elements(parse(html));
  const article = document.filter((n) =>
    attr(n, "class")
      .split(/\s+/)
      .includes("vp-doc"),
  );
  const root = article[0];
  if (article.length !== 1 || !root)
    return err("Expected one rendered article");
  const headings = elements(root)
    .filter((n) => /^h[1-6]$/.test(n.tagName))
    .map((n) => visible(n).trim());
  const meta = document.find(
    (n) =>
      n.tagName === "meta" &&
      attr(n, "name") === "description",
  );
  const description = meta
    ? attr(meta, "content")
    : "";
  const body = visible(root).trim();
  return headings.length &&
    body &&
    Array.from(body).length <= 131072
    ? ok({ headings, body, description })
    : err("Invalid rendered article");
};
