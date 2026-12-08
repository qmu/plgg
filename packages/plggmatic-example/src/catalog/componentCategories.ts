import { type SoftStr } from "plgg";
import { attr, el, text } from "plgg-view";
import { type Label } from "./locale.ts";
import { type Page } from "./page.ts";
import {
  type Ctx,
  type Node,
  h1,
  para,
} from "./parts.ts";

/**
 * The components, a few pages to the whole set — the way
 * an admin theme groups them: one page per kind, each
 * laying out every component of that kind with its live
 * examples and calls. A component's own page still
 * exists at its address, so links to it keep working; it
 * is just not listed in the sidebar.
 */
type Category = Readonly<{
  id: SoftStr;
  title: SoftStr;
  lead: SoftStr;
  members: ReadonlyArray<SoftStr>;
}>;

const categoriesOf = (
  label: Label,
): ReadonlyArray<Category> => [
  {
    id: "ui-actions",
    title: label(
      "ボタンと操作",
      "Buttons and actions",
    ),
    lead: label(
      "押して何かを起こす部品です。",
      "Parts that make something happen when pressed.",
    ),
    members: [
      "buttons",
      "icon-button",
      "segmented",
      "links",
      "menu",
      "toolbar",
    ],
  },
  {
    id: "ui-navigation",
    title: label("ナビゲーション", "Navigation"),
    lead: label(
      "ページの中や間を移動する部品です。",
      "Parts that move within and between pages.",
    ),
    members: [
      "tabs",
      "pagination",
      "steps",
      "accordion",
    ],
  },
  {
    id: "ui-forms",
    title: label("フォーム", "Forms"),
    lead: label(
      "値を入力し、選ぶ部品です。",
      "Parts for entering and choosing values.",
    ),
    members: [
      "fields",
      "properties",
      "radio",
      "check-group",
      "number-input",
      "search-field",
      "suggest-input",
      "date-input",
      "slider",
      "file-input",
      "code-input",
      "contact-form",
    ],
  },
  {
    id: "ui-data",
    title: label("データ表示", "Data display"),
    lead: label(
      "内容やデータを見せる部品です。表は2種類あります。見せるだけなら表（data-table）、利用者が列見出しで並べ替えるなら並べ替え可能な表（sort-table）を使います。並べ替えの状態はアプリが持ちます。",
      "Parts that present content and data. There are two tables: the data table to show records, and the sortable table when readers order by a heading. Your application keeps the sort state.",
    ),
    members: [
      "data-table",
      "sort-table",
      "item-list",
      "row-list",
      "desc-list",
      "card",
      "badge",
      "avatar",
      "divider",
      "code-block",
      "empty-state",
      "calendar",
    ],
  },
  {
    id: "ui-feedback",
    title: label("フィードバック", "Feedback"),
    lead: label(
      "状態や結果を知らせる部品です。",
      "Parts that report state and outcome.",
    ),
    members: [
      "alert",
      "toasts",
      "progress",
      "loading",
      "tooltip",
    ],
  },
  {
    id: "ui-overlays",
    title: label(
      "オーバーレイと分割",
      "Overlays and panes",
    ),
    lead: label(
      "画面に重ねる部品と、画面を分ける部品です。",
      "Parts laid over the screen, and parts that divide it.",
    ),
    members: [
      "dialog",
      "popover",
      "drawer",
      "splitter",
    ],
  },
  {
    id: "ui-site",
    title: label("サイトの部品", "Site parts"),
    lead: label(
      "ドキュメントサイトや製品ページの枠に使う部品です。",
      "Parts for the frame of a documentation site or product page.",
    ),
    members: [
      "shell-brand",
      "theme",
      "language",
      "connector",
      "heading-anchor",
      "doc-pager",
      "code-copy",
      "hero",
    ],
  },
];

const demoted: Readonly<Record<string, string>> =
  {
    h1: "h2",
    h2: "h3",
    h3: "h4",
    h4: "h5",
    h5: "h6",
  };

/** A page's nodes one heading level down. */
const demote = (node: Node): Node =>
  node.__tag !== "Element"
    ? node
    : {
        __tag: "Element",
        content: {
          ...node.content,
          tag:
            demoted[node.content.tag] ??
            node.content.tag,
          children:
            node.content.children.map(demote),
        },
      };

const isTitle = (node: Node): boolean =>
  node.__tag === "Element" &&
  node.content.tag === "h1";

/**
 * A component's section on its category page: its own
 * title as an addressable heading, then its page's body
 * one level down.
 */
const section =
  (ctx: Ctx) =>
  (page: Page): ReadonlyArray<Node> => [
    el(
      "h2",
      [attr("id", page.id)],
      [text(page.title)],
    ),
    ...page
      .body(ctx)
      .filter((node: Node) => !isTitle(node))
      .map(demote),
  ];

/**
 * Which component pages each category page gathers, by
 * id — the sidebar nests them one level under it.
 */
export const componentCategoryMembers = (
  label: Label,
): ReadonlyMap<SoftStr, ReadonlyArray<SoftStr>> =>
  new Map(
    categoriesOf(label).map(
      (c: Category) => [c.id, c.members] as const,
    ),
  );

export const componentCategoryPages = (
  label: Label,
  group: SoftStr,
  members: ReadonlyArray<Page>,
): ReadonlyArray<Page> =>
  categoriesOf(label).map(
    (c: Category): Page => ({
      id: c.id,
      title: c.title,
      group,
      wide: false,
      body: (ctx: Ctx) => [
        h1(c.title),
        para(c.lead),
        ...c.members.flatMap((id: SoftStr) =>
          members
            .filter(
              (page: Page) => page.id === id,
            )
            .flatMap(section(ctx)),
        ),
      ],
    }),
  );
