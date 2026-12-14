import {
  fromNullable,
  type Option,
  type SoftStr,
} from "plgg";
import {
  paneConstants,
  type PaneIslandKind,
  type PaneNode,
} from "plggstrap";
import {
  type Html,
  renderToString,
} from "plggpress/framework";
import {
  paneFragment,
  isFragmentElement,
  isFragmentText,
  type FragmentNode,
} from "plggpress/vendors/parse5/paneFragment";

const dropped = new Set([
  "script",
  "style",
  "link",
  "base",
  "meta",
  "template",
  "noscript",
  "frame",
  "frameset",
  "iframe",
  "object",
  "embed",
  "applet",
  "portal",
  "fencedframe",
  "form",
  "input",
  "button",
  "select",
  "textarea",
  "option",
  "optgroup",
  "datalist",
  "fieldset",
  "label",
  "output",
  "meter",
  "progress",
  "video",
  "audio",
  "picture",
  "source",
  "track",
  "canvas",
]);

const islandKind = (
  name: SoftStr,
): PaneIslandKind =>
  name === "plggstrap-page"
    ? "catalog"
    : name === "plgg-flow"
      ? "flow"
      : name === "plgg-diagram"
        ? "diagram"
        : "other";

const projectNode = (
  node: FragmentNode,
  inLink: boolean,
): ReadonlyArray<PaneNode> => {
  if (isFragmentText(node))
    return [{ tag: "text", value: node.value }];
  if (
    !isFragmentElement(node) ||
    dropped.has(node.tagName)
  )
    return [];

  const attribute = (
    name: SoftStr,
  ): Option<SoftStr> =>
    fromNullable(
      node.attrs.find(
        (attr) =>
          attr.name === name && !attr.namespace,
      )?.value,
    );
  const children = (linked: boolean) =>
    node.childNodes.flatMap((child) =>
      projectNode(child, linked),
    );
  const classes = attribute("class");
  const hasClass = (key: SoftStr): boolean =>
    classes.__tag === "Some" &&
    classes.content.split(/\s+/).includes(key);

  const island = attribute("data-island");
  if (
    node.tagName === "div" &&
    island.__tag === "Some" &&
    !inLink
  )
    return [
      {
        tag: "island",
        kind: islandKind(island.content),
        children: children(false),
      },
    ];

  if (node.tagName === "a") {
    const href = attribute("href");
    return inLink || href.__tag === "None"
      ? children(inLink)
      : [
          {
            tag: "link",
            href: href.content,
            children: children(true),
          },
        ];
  }
  if (node.tagName === "img") {
    const alt = attribute("alt");
    const src = attribute("src");
    const label =
      alt.__tag === "Some"
        ? alt.content.slice(0, 512)
        : "";
    return inLink
      ? [{ tag: "text", value: label }]
      : [
          {
            tag: "illustration",
            alt: label,
            ...(src.__tag === "Some"
              ? { href: src.content }
              : {}),
          },
        ];
  }
  if (
    node.tagName === "br" ||
    node.tagName === "hr"
  )
    return [{ tag: node.tagName }];
  if (
    inLink &&
    (node.tagName === "details" ||
      node.tagName === "summary")
  )
    return children(true);

  const tone = paneConstants.tones.find(
    (kind) =>
      hasClass("vp-callout-" + kind) ||
      hasClass("callout-" + kind),
  );
  const callout =
    node.tagName === "div" &&
    (hasClass("vp-callout") ||
      hasClass("callout"));
  const element = callout
    ? "blockquote"
    : paneConstants.groupElements.find(
        (tag) => tag === node.tagName,
      );
  if (!element) return children(inLink);
  const anchor = attribute("id");
  const token =
    element === "span" &&
    paneConstants.syntaxKinds.find((kind) =>
      hasClass("tok-" + kind),
    );
  return [
    {
      tag: "group",
      element,
      ...(paneConstants.headings.some(
        (heading) => heading === element,
      ) && anchor.__tag === "Some"
        ? { anchor: anchor.content }
        : {}),
      ...(token ? { token } : {}),
      ...(element === "blockquote" && tone
        ? { tone }
        : {}),
      children: children(inLink),
    },
  ];
};

export const projectPaneNodes = (
  html: Html<never>,
): ReadonlyArray<PaneNode> =>
  paneFragment(renderToString(html)).flatMap(
    (node) => projectNode(node, false),
  );
