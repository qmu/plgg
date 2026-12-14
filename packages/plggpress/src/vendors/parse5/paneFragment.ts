import {
  parseFragment,
  type DefaultTreeAdapterTypes,
} from "parse5";

type HtmlElement =
  DefaultTreeAdapterTypes.Element;
type HtmlText = DefaultTreeAdapterTypes.TextNode;
export type FragmentNode =
  DefaultTreeAdapterTypes.ChildNode;

export const paneFragment = (
  source: string,
): ReadonlyArray<FragmentNode> =>
  parseFragment(source).childNodes;

export const isFragmentText = (
  node: FragmentNode,
): node is HtmlText =>
  node.nodeName === "#text" && "value" in node;

export const isFragmentElement = (
  node: FragmentNode,
): node is HtmlElement =>
  "tagName" in node &&
  node.namespaceURI ===
    "http://www.w3.org/1999/xhtml";
