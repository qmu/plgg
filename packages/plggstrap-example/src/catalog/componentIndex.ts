import { type Label } from "./locale.ts";
import {
  type SoftStr,
  type Option,
  none,
  some,
  matchOption,
} from "plgg";
import { card, exampleClass } from "plggstrap";
import { type Page } from "./page.ts";
import {
  type Ctx,
  type Node,
  h1,
  h2,
  para,
} from "./parts.ts";

/**
 * The first live example on a page: the component as its
 * own page shows it first.
 */
const firstExample = (
  nodes: ReadonlyArray<Node>,
): Option<Node> =>
  nodes.reduce<Option<Node>>(
    (found, node) =>
      matchOption<Node, Option<Node>>(
        () =>
          node.__tag !== "Element"
            ? none()
            : node.content.attributes.some(
                  (a) =>
                    a.__tag === "Attr" &&
                    a.content.name === "class" &&
                    a.content.value ===
                      exampleClass,
                )
              ? some(node)
              : firstExample(
                  node.content.children,
                ),
        (hit: Node) => some(hit),
      )(found),
    none(),
  );

/**
 * One basic component a UI framework is expected to
 * carry, and the page that shows it here — or none, when
 * plggstrap does not have it yet. The list is the honest
 * measure of the catalog: a missing page reads as missing.
 */
type Entry = Readonly<{
  name: SoftStr;
  what: SoftStr;
  page: SoftStr;
}>;
const have = (
  name: SoftStr,
  what: SoftStr,
  page: SoftStr,
): Entry => ({ name, what, page });

type Family = Readonly<{
  title: SoftStr;
  entries: ReadonlyArray<Entry>;
}>;

export const componentIndex = (
  label: Label,
  pageOf: (id: SoftStr) => Option<Page>,
): Page => {
  const families: ReadonlyArray<Family> = [
    {
      title: label("操作", "Actions"),
      entries: [
        have(
          label(
            "ホームへのブランドリンク",
            "Brand home link",
          ),
          label(
            "サイドバーではサイト名、ドロワーでは「ホーム」を表示する",
            "Show the site title in the sidebar and Home in the drawer",
          ),
          "shell-brand",
        ),
        have(
          label("ボタン", "Button"),
          label(
            "クリックで操作を実行する",
            "Trigger an action",
          ),
          "buttons",
        ),
        have(
          label("リンク", "Link"),
          label(
            "別のページを開く",
            "Open another page",
          ),
          "links",
        ),
        have(
          label("パンくずリスト", "Breadcrumbs"),
          label(
            "現在のページの階層を示す",
            "Show the path to the current item",
          ),
          "links",
        ),
        have(
          label(
            "テーマ切り替え",
            "Appearance toggle",
          ),
          label(
            "ライトテーマとダークテーマを切り替える",
            "Switch between light and dark colors",
          ),
          "theme",
        ),
        have(
          label("アイコンボタン", "Icon button"),
          label(
            "アイコンのみで操作を示す",
            "Fit an action into a small space",
          ),
          "icon-button",
        ),
        have(
          label("メニュー", "Action menu"),
          label(
            "操作の一覧を開く",
            "Open a list of commands",
          ),
          "menu",
        ),
        have(
          label("タブ", "Tabs"),
          label(
            "ページ内の表示を切り替える",
            "Switch views within a page",
          ),
          "tabs",
        ),
        have(
          label("ページ送り", "Pagination"),
          label(
            "一覧をページ単位で切り替える",
            "Move between pages of results",
          ),
          "pagination",
        ),
        have(
          label("ステップ", "Steps"),
          label(
            "一連の手順と現在位置を示す",
            "Show progress through a sequence",
          ),
          "steps",
        ),
        have(
          label("アコーディオン", "Accordion"),
          label(
            "見出しごとに内容を折りたたんで開閉する",
            "Expand and collapse sections",
          ),
          "accordion",
        ),
        have(
          label("ツールバー", "Toolbar"),
          label(
            "対象への操作を横一列にまとめる",
            "Group actions for one object",
          ),
          "toolbar",
        ),
        have(
          label("分割の境界", "Split view"),
          label(
            "隣接する領域の大きさをドラッグで調整する",
            "Resize adjacent regions",
          ),
          "splitter",
        ),
        have(
          label("ポップオーバー", "Popover"),
          label(
            "補足説明や設定をその場で開く",
            "Open details or settings in place",
          ),
          "popover",
        ),
        have(
          label("ドロワー", "Drawer"),
          label(
            "画面の端から補助パネルを開く",
            "Open a side panel",
          ),
          "drawer",
        ),
      ],
    },
    {
      title: label("入力", "Input"),
      entries: [
        have(
          label(
            "静的なお問い合わせフォーム",
            "Static contact form",
          ),
          label(
            "サーバー生成 HTML で入力欄と通知を構成する",
            "Fields and feedback in server-rendered HTML",
          ),
          "contact-form",
        ),
        have(
          label("1 行の入力欄", "Text field"),
          label(
            "短いテキストを入力する",
            "Enter a short value",
          ),
          "fields",
        ),
        have(
          label("複数行の入力欄", "Text area"),
          label(
            "複数行のテキストを入力する",
            "Enter several lines of text",
          ),
          "fields",
        ),
        have(
          label(
            "セレクトボックス",
            "Select field",
          ),
          label(
            "一覧から 1 つ選択する",
            "Pick an option from a list",
          ),
          "fields",
        ),
        have(
          label("チェックボックス", "Checkbox"),
          label(
            "項目を選択・解除する",
            "Select or clear a value",
          ),
          "fields",
        ),
        have(
          label("スイッチ", "Switch"),
          label(
            "設定のオン・オフを即座に切り替える",
            "Turn a setting on or off",
          ),
          "properties",
        ),
        have(
          label("設定項目", "Property list"),
          label(
            "設定名と操作コントロールを 1 行に並べる",
            "Pair a setting with its control",
          ),
          "properties",
        ),
        have(
          label("フォーム", "Forms"),
          label(
            "入力項目の宣言からフォームを組み立てる",
            "Build a form from field declarations",
          ),
          "tpl-forms",
        ),
        have(
          label("ラジオボタン", "Radio group"),
          label(
            "並んだ選択肢から 1 つ選択する",
            "Choose one visible option",
          ),
          "radio",
        ),
        have(
          label(
            "切り替えボタン",
            "Segmented control",
          ),
          label(
            "横に並んだ 2〜4 個の選択肢から 1 つ選ぶ",
            "Switch between a few adjacent choices",
          ),
          "segmented",
        ),
        have(
          label("数値の入力欄", "Number field"),
          label(
            "数値を入力・増減する",
            "Enter or step through numbers",
          ),
          "number-input",
        ),
        have(
          label("検索欄", "Search field"),
          label(
            "キーワードで一覧を絞り込む",
            "Filter rows by a search term",
          ),
          "search-field",
        ),
        have(
          label("日付の入力欄", "Date field"),
          label(
            "日付を選択する",
            "Choose a date",
          ),
          "date-input",
        ),
        have(
          label("スライダー", "Slider"),
          label(
            "指定した範囲内で値を調整する",
            "Adjust a value within a range",
          ),
          "slider",
        ),
        have(
          label("ファイルの選択", "File picker"),
          label(
            "ローカルのファイルを選択する",
            "Choose a local file",
          ),
          "file-input",
        ),
        have(
          label("コード入力欄", "Code input"),
          label(
            "ソースコードを入力・編集する",
            "Edit source text",
          ),
          "code-input",
        ),
        have(
          label(
            "入力候補付きの入力欄",
            "Input with suggestions",
          ),
          label(
            "入力に応じて候補を提示する",
            "Suggest values as the reader types",
          ),
          "suggest-input",
        ),
        have(
          label("複数選択", "Checkbox group"),
          label(
            "一覧から複数の項目を選択する",
            "Select several items",
          ),
          "check-group",
        ),
      ],
    },
    {
      title: label("表示", "Display"),
      entries: [
        have(
          label(
            "文字（見出しと本文）",
            "Headings and prose",
          ),
          label(
            "見出しや本文の組版スタイルを確認する",
            "Set type for titles and paragraphs",
          ),
          "type",
        ),
        have(
          label("表", "Data table"),
          label(
            "データを行と列で表示する",
            "Show values in rows and columns",
          ),
          "data-table",
        ),
        have(
          label("一覧", "Item list"),
          label(
            "項目を同じ形式の行で並べる",
            "Repeat a row for each item",
          ),
          "item-list",
        ),
        have(
          label("操作の一覧", "Action list"),
          label(
            "押すと開く行を並べる",
            "Rows that each open something",
          ),
          "action-list",
        ),
        have(
          label("会話", "Conversation"),
          label(
            "依頼と返事、入力欄、候補",
            "Requests and replies, the composer, suggestions",
          ),
          "conversation",
        ),
        have(
          label("作業画面", "Workbench"),
          label(
            "列の帯、作業領域、図、埋め込み画面",
            "Column strip, work area, graph, embedded view",
          ),
          "workbench",
        ),
        have(
          label("説明リスト", "Description list"),
          label(
            "項目名と値を組にして表示する",
            "Pair terms with values",
          ),
          "desc-list",
        ),
        have(
          label("カード", "Card"),
          label(
            "関連する情報や操作をひとまとまりにする",
            "Group related content and actions",
          ),
          "card",
        ),
        have(
          label("バッジ", "Badge"),
          label(
            "状態や件数を示す",
            "Show a status or count",
          ),
          "badge",
        ),
        have(
          label("タグ", "Tag"),
          label(
            "項目の分類ラベルを示す",
            "Identify a category",
          ),
          "badge",
        ),
        have(
          label("アバター", "Avatar"),
          label(
            "名前の頭文字で人や組織などを表す",
            "Identify an item by its initial",
          ),
          "avatar",
        ),
        have(
          label("区切り線", "Divider"),
          label(
            "内容の区切りを示す",
            "Separate groups of content",
          ),
          "divider",
        ),
        have(
          label("コードブロック", "Code block"),
          label(
            "コードを等幅フォントで整形して表示する",
            "Preserve code formatting",
          ),
          "code-block",
        ),
        have(
          label(
            "データがない場合",
            "Empty state",
          ),
          label(
            "データがない理由と次の操作を案内する",
            "Explain an empty list and offer a next step",
          ),
          "empty-state",
        ),
        have(
          label(
            "行のリスト",
            "Row list and status line",
          ),
          label(
            "選択可能な行を並べ、状態を 1 行で示す",
            "Select a line and read its status",
          ),
          "row-list",
        ),
        have(
          label(
            "並べ替え可能な表",
            "Sortable table",
          ),
          label(
            "列見出しをクリックして行を並べ替える",
            "Reorder rows by a column",
          ),
          "sort-table",
        ),
        have(
          label("カレンダー", "Calendar"),
          label(
            "月単位のカレンダーから日付を選ぶ",
            "Pick a day within a month",
          ),
          "calendar",
        ),
      ],
    },
    {
      title: label("通知", "Feedback"),
      entries: [
        have(
          label(
            "ダイアログ",
            "Confirmation dialog",
          ),
          label(
            "重要な操作を実行する前に確認を求める",
            "Confirm before proceeding",
          ),
          "dialog",
        ),
        have(
          label("トースト", "Toast"),
          label(
            "操作の結果を一時的な通知で知らせる",
            "Report the result of an action",
          ),
          "toasts",
        ),
        have(
          label("アラート", "Alert"),
          label(
            "ページ内に常設の通知メッセージを表示する",
            "Keep a notice in the page",
          ),
          "alert",
        ),
        have(
          label("進捗表示", "Progress"),
          label(
            "処理の進捗率を示す",
            "Show how much work is complete",
          ),
          "progress",
        ),
        have(
          label("スピナー", "Spinner"),
          label(
            "処理や読み込みが進行中であることを示す",
            "Indicate that work is underway",
          ),
          "loading",
        ),
        have(
          label("スケルトン", "Skeleton"),
          label(
            "読み込み完了前にレイアウトの骨格を示す",
            "Preview the layout while content loads",
          ),
          "loading",
        ),
        have(
          label("ツールチップ", "Tooltip"),
          label(
            "ホバーやフォーカス時に短い補足説明を表示する",
            "Show a short explanation on hover or focus",
          ),
          "tooltip",
        ),
      ],
    },
  ];

  const all = families.flatMap(
    (f: Family) => f.entries,
  );
  const made = all.filter(
    (e: Entry) => e.page !== "",
  );

  const entryCard = (ctx: Ctx, e: Entry): Node =>
    card({
      title: some(e.name),
      body: [
        para(e.what),
        ...matchOption<Page, ReadonlyArray<Node>>(
          () => [],
          (page: Page) =>
            matchOption<
              Node,
              ReadonlyArray<Node>
            >(
              () => [],
              (shown: Node) => [shown],
            )(firstExample(page.body(ctx))),
        )(pageOf(e.page)),
      ],
      foot:
        e.page === ""
          ? [para(label("未実装", "Unavailable"))]
          : [
              ctx.link(
                e.page,
                label(
                  "使い方を見る",
                  "How to use it",
                ),
              ),
            ],
    });

  return {
    id: "components",
    title: label(
      "コンポーネント一覧",
      "Component index",
    ),
    group: label("コンポーネント", "Components"),
    wide: false,
    body: (ctx: Ctx) => [
      h1(
        label(
          "コンポーネント一覧",
          "Component index",
        ),
      ),
      para(
        label(
          "用途からコンポーネントを探すための一覧です。各カードのサンプルは実際に操作できます。「使い方を見る」をクリックすると、各コンポーネントの詳細ページが右隣の列に開きます。",
          "Find a component by what you need it for. Each card's sample works; follow How to use it for the component's page.",
        ),
      ),
      para(
        label(
          `管理画面やドキュメントサイトでよく使われる ${all.length} 種類のコンポーネントのうち、現在 ${made.length} 種類を提供しています。未提供の項目には「未実装」と表示されます。`,
          `These are ${all.length} components commonly needed in admin screens and documentation sites; plggstrap provides ${made.length} of them. Those marked Unavailable do not exist yet.`,
        ),
      ),
      para(
        label(
          "各コンポーネントのページは、動作するサンプル、インポートとプロパティ、アプリが持つ状態とメッセージ、CSS、実装例の順に構成されています。代表的な構成例として",
          "Each component page follows the same order: a working sample, import and props, application state and messages, CSS, then usage. See ",
        ),
        ctx.link(
          "buttons",
          label("ボタン", "Buttons"),
        ),
        label("、", ", "),
        ctx.link(
          "fields",
          label("入力欄", "Form fields"),
        ),
        label("、", ", "),
        ctx.link(
          "sort-table",
          label(
            "並べ替え可能な表",
            "Sortable table",
          ),
        ),
        label(
          "などを参照してください。",
          " as representative examples.",
        ),
      ),
      ...families.flatMap((f: Family) => [
        h2(f.title),
        ...f.entries.map((e: Entry) =>
          entryCard(ctx, e),
        ),
      ]),
    ],
  };
};
