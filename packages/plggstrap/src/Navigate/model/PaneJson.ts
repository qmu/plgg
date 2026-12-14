import { type SoftStr } from "plgg";
import {
  colors,
  type Color,
} from "plggstrap/Style/model/token";
import {
  syntaxKinds,
  type SyntaxKind,
} from "plggstrap/Style/model/syntax";

export const paneFormatVersion = 1;
export const paneSiteFile = "site.pane.json";
export const panePageFile = "index.pane.json";
export const paneSiteBytes = 256 * 1024;
export const panePageBytes = 1024 * 1024;

const vocabulary = <T extends SoftStr>(
  ...values: ReadonlyArray<T>
): ReadonlyArray<T> => values;

export const paneGroupElements = vocabulary(
  "p",
  "div",
  "span",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "em",
  "b",
  "i",
  "del",
  "small",
  "sub",
  "sup",
  "kbd",
  "pre",
  "code",
  "blockquote",
  "ul",
  "ol",
  "li",
  "dl",
  "dt",
  "dd",
  "table",
  "caption",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "figure",
  "figcaption",
  "details",
  "summary",
);
const headings = vocabulary(
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
);
const tones = vocabulary(
  "note",
  "tip",
  "warning",
  "danger",
);
const islands = vocabulary(
  "catalog",
  "flow",
  "diagram",
  "other",
);
const layouts = vocabulary(
  "doc",
  "home",
  "sheet",
);
const linkKinds = vocabulary("doc", "link");
const sidebarStyles = vocabulary(
  "plain",
  "tree",
  "numbered",
);
const sidebarGroups = vocabulary(
  "open",
  "toggle",
);
const contentWidths = vocabulary(
  "measure",
  "fill",
);

export const paneConstants = {
  version: paneFormatVersion,
  siteFile: paneSiteFile,
  pageFile: panePageFile,
  groupElements: paneGroupElements,
  headings,
  tones,
  islands,
  layouts,
  linkKinds,
  sidebarStyles,
  sidebarGroups,
  contentWidths,
  colors,
  syntaxKinds,
};

export type PaneConstants = Readonly<
  typeof paneConstants
>;
export type PaneGroupElement =
  (typeof paneGroupElements)[number];
export type PaneTone = (typeof tones)[number];
export type PaneIslandKind =
  (typeof islands)[number];

export type PaneNode =
  | Readonly<{ tag: "text"; value: SoftStr }>
  | Readonly<{ tag: "br" | "hr" }>
  | Readonly<{
      tag: "group";
      element: PaneGroupElement;
      children: ReadonlyArray<PaneNode>;
      anchor?: SoftStr;
      token?: SyntaxKind;
      tone?: PaneTone;
    }>
  | Readonly<{
      tag: "link";
      href: SoftStr;
      children: ReadonlyArray<PaneNode>;
    }>
  | Readonly<{
      tag: "illustration";
      alt: SoftStr;
      href?: SoftStr;
    }>
  | Readonly<{
      tag: "island";
      kind: PaneIslandKind;
      children: ReadonlyArray<PaneNode>;
    }>;

export type PaneLink = Readonly<{
  text: SoftStr;
  href: SoftStr;
  kind: (typeof linkKinds)[number];
}>;
export type PaneItem = Readonly<{
  text: SoftStr;
  href?: SoftStr;
  kind: PaneLink["kind"];
  items: ReadonlyArray<PaneItem>;
}>;
export type PaneGroup = Readonly<{
  text: SoftStr;
  items: ReadonlyArray<PaneItem>;
}>;
export type PaneLanguage = Readonly<{
  label: SoftStr;
  code: SoftStr;
  base: SoftStr;
  prompt: SoftStr;
  homeLabel?: SoftStr;
}>;
export type PaneThemeScheme = Readonly<{
  palette: Readonly<Record<Color, SoftStr>>;
  syntax: Readonly<Record<SyntaxKind, SoftStr>>;
}>;
export type PaneTheme = Readonly<{
  light: PaneThemeScheme;
  dark: PaneThemeScheme;
}>;
export type PaneSite = Readonly<{
  v: typeof paneFormatVersion;
  revision: SoftStr;
  base: SoftStr;
  lang: SoftStr;
  title: SoftStr;
  homeLabel?: SoftStr;
  tagline?: SoftStr;
  copyright: SoftStr;
  footerLink?: PaneLink;
  nav: ReadonlyArray<PaneLink>;
  sidebar: ReadonlyArray<PaneGroup>;
  sidebarStyle: (typeof sidebarStyles)[number];
  sidebarGroups: (typeof sidebarGroups)[number];
  contentWidth: (typeof contentWidths)[number];
  languages: ReadonlyArray<PaneLanguage>;
  social: ReadonlyArray<PaneLink>;
  theme: PaneTheme;
}>;
export type PanePager = Readonly<{
  prev?: PaneLink;
  next?: PaneLink;
}>;
export type PanePage = Readonly<{
  v: typeof paneFormatVersion;
  revision: SoftStr;
  site: SoftStr;
  route: SoftStr;
  lang: SoftStr;
  title: SoftStr;
  description?: SoftStr;
  layout: (typeof layouts)[number];
  hero?: ReadonlyArray<PaneNode>;
  body: ReadonlyArray<PaneNode>;
  pager?: PanePager;
}>;
