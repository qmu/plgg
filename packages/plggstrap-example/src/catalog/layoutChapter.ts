import { cssVar } from "plggstrap";
import { attr, el } from "plgg-view";
import { type Label } from "./locale.ts";
import { type Page } from "./page.ts";
import {
  h1,
  h2,
  para,
  code,
  list,
  source,
  plainSource,
  table,
} from "./parts.ts";

/**
 * THE LAYOUT SYSTEM — how a screen is put together and
 * how it behaves. None of it is a look: every skin draws
 * the same columns, opening the same way.
 */
export const layoutChapter = (
  label: Label,
): ReadonlyArray<Page> => {
  const chapter = label("レイアウト", "Layout");

  const layoutRules: Page = {
    id: "layout",
    title: label(
      "レイアウトの基本",
      "Layout basics",
    ),
    group: chapter,
    wide: false,
    body: ({ link }) => [
      h1(
        label(
          "レイアウトの基本",
          "Layout basics",
        ),
      ),
      para(
        label(
          "レイアウトの章では、列を単位として画面をどう組み立てるかを、言葉で仕様として定めます。どの決まりにも、読む人の視線と理解をどう導くかという理由があります。色や文字の形は",
          "This chapter defines in words how a screen is built from columns. Every rule has a reason: how it guides the reader's eye and understanding. Colors and type belong to ",
        ),
        link("skins", label("スキン", "skins")),
        label(
          "で差し替えますが、ここで定める仕様はどのスキンでも変わりません。",
          " and can be swapped, but the rules here hold under every skin.",
        ),
      ),
      h2(
        label(
          "仕様とその理由",
          "The rules and their reasons",
        ),
      ),
      list(
        [
          link(
            "column",
            label(
              "列の構成",
              "Anatomy of a column",
            ),
          ),
          label(
            "：ページを上下に積まず、列として横に並べます。一覧で選んだ行を見ながら、その詳細を隣の列で確かめられます。",
            ": pages stand side by side as columns rather than stacked, so the chosen row in a list stays in view while its details are read in the next column.",
          ),
        ],
        [
          link(
            "open",
            label(
              "右に開く",
              "Opening the next column",
            ),
          ),
          label(
            "：リンク先は、元のページを残したまま右隣に開きます。左を見ればどこから来たかがわかり、一覧に戻らずに次の候補を選べます。途中の列で選び直すと右側だけが入れ替わり、いま比べている経路だけが画面に残ります。",
            ": a destination opens to the right while its source stays. Looking left shows where you came from, and the next candidate can be picked without going back. Choosing again in an earlier column replaces only what lies to its right, so the screen holds just the path being compared.",
          ),
        ],
        [
          link(
            "narrow",
            label("狭い画面", "Narrow screens"),
          ),
          label(
            "：狭い画面でも列の順序は変えず、1 列ずつ表示します。横に戻れば、直前の一覧から選び直せます。",
            ": on a narrow screen the order stays and one column shows at a time; moving back sideways returns to the previous list to choose again.",
          ),
        ],
        [
          link(
            "share",
            label(
              "列幅と表示列数",
              "Sharing column width",
            ),
          ),
          label(
            "：表示できる列の数には上限があり、それを超えた列は横にスクロールして表示します。列を追加しても、既に開いている列をさらに押し縮めません。",
            ": only so many columns show at once, and columns beyond that are reached by scrolling sideways, so opening another column never squeezes the ones already open.",
          ),
        ],
        [
          link(
            "sidebar",
            label("サイドバー", "Sidebar"),
          ),
          label(
            "：目次は左端に固定します。広い画面では、詳細を読んでいる途中でも別の章を選べます。",
            ": the table of contents stays at the left edge, so on a wide screen another chapter can be chosen even mid-way through a detail.",
          ),
        ],
        [
          link(
            "metrics",
            label("寸法", "Dimensions"),
          ),
          label(
            "：余白や見出しの位置は、すべての列で同じ尺度にそろえます。隣の列でも、見出しと本文を同じ位置で探せます。",
            ": spacing and heading positions follow one scale across every column, so headings and text are found in the same place in the next column too.",
          ),
        ],
        [
          link(
            "header-actions",
            label(
              "ヘッダーと列の操作",
              "Header actions",
            ),
          ),
          label(
            "：列ごとの操作は、その列のヘッダーに集めます。どの列に対する操作かが位置でわかります。",
            ": actions on a column gather in its header, so where an action sits says which column it acts on.",
          ),
        ],
        [
          link(
            "motion",
            label("アニメーション", "Motion"),
          ),
          label(
            "：表示しきれない位置に列を開いたときは、その列まで横に移動して、どこに開いたかを示します。動きを減らす設定にしていれば動きません。",
            ": when a column opens beyond what fits on screen, the strip moves to it to show where it opened; with reduced motion set, nothing moves.",
          ),
        ],
      ),
      h2(label("実装する", "Implementing it")),
      para(
        label(
          "仕様を画面にする方法は 2 つあります。状態と遷移を自分で持つなら、",
          "There are two ways to put the rules on screen. To own the state and the navigation yourself, use ",
        ),
        link(
          "shell",
          label(
            "標準レイアウトの実装",
            "the shell",
          ),
        ),
        label("を使います。", "; "),
        link(
          "first-screen",
          label(
            "最初の画面を作る",
            "Build your first screen",
          ),
        ),
        label(
          "で作った画面がこの方法です。メニュー、検索、一覧、詳細をデータとして宣言し、遷移と URL の扱いを任せるなら、",
          " builds a screen this way. To declare menus, search, lists and details as data and leave navigation and the URL to plggstrap, use ",
        ),
        link(
          "declarations",
          label(
            "宣言から一覧と詳細を作る",
            "building from a declaration",
          ),
        ),
        label("の方法を使います。", "."),
      ),
      h2(label("画面の例", "Screen examples")),
      para(
        label(
          "仕様と実装を組み合わせた完成例です。一覧から詳細を開き、選び直すと右が入れ替わる基本の形は",
          "Finished screens that combine the rules and an implementation. The basic shape, opening a detail from a list and replacing it on a new choice, is in ",
        ),
        link(
          "tpl-business",
          label(
            "業務アプリ",
            "Business application",
          ),
        ),
        label(
          "で、固定パネルと列を組み合わせる形は",
          "; a pinned panel beside the columns is in ",
        ),
        link(
          "tpl-workspace",
          label("ワークスペース", "Workspace"),
        ),
        label(
          "で、入力から確認と通知までの流れは",
          "; input through confirmation and notice is in ",
        ),
        link(
          "tpl-forms",
          label("フォーム", "Forms"),
        ),
        label("で試せます。", "."),
      ),
      h2(
        label(
          "レイアウトとスキンの役割",
          "Layout and appearance",
        ),
      ),
      table(
        [
          label(
            "レイアウトの仕組み（変わらない）",
            "System",
          ),
          label(
            "スキン（差し替えられる）",
            "Skin",
          ),
        ],
        [
          [
            label(
              "列の並び、開く向き",
              "Order and direction of columns",
            ),
            label(
              "線の色、角の丸み",
              "Border color and corner radius",
            ),
          ],
          [
            label(
              "列の構成（本文と三点メニュー）",
              "Header and scrollable body",
            ),
            label(
              "文字の種類、大きさ",
              "Typefaces and sizes",
            ),
          ],
          [
            label(
              "列幅と表示する列数",
              "How columns share space",
            ),
            label(
              "強調表示の方法（白黒反転や背景色）",
              "How selections are marked",
            ),
          ],
          [
            label(
              "操作時の動き",
              "Which elements move",
            ),
            label(
              "アニメーションの速さ、影の濃さ",
              "Timing and shadows",
            ),
          ],
        ],
      ),
      h2(
        label(
          "コンポーネントの配置",
          "Where components go",
        ),
      ),
      para(
        label("ボタンや入力欄などの", "Place "),
        link(
          "components",
          label("コンポーネント", "components"),
        ),
        label(
          "は列の本文に配置します。列の位置や幅はレイアウトで決まります。",
          " such as buttons and fields in the body of a column.",
        ),
      ),
      h2(
        label(
          "列の中を組み立てる",
          "Compose the contents of a column",
        ),
      ),
      para(
        label(
          "row は子要素を横に、column は縦に並べます。pane は領域の役割を表します。たとえば mainPane は main 要素を返します。どれもスタイルの配列と子要素の配列を受け取ります。",
          "Use row to arrange children horizontally and column to stack them. A pane identifies the region’s role. For example, mainPane renders a main landmark. Each builder takes a list of style parts and a list of children.",
        ),
      ),
      source(
        'row([], [column([], [mainPane([], [text("Notes")])])])',
      ),
    ],
  };

  const columnPage: Page = {
    id: "column",
    title: label(
      "列の構成",
      "Anatomy of a column",
    ),
    group: chapter,
    wide: false,
    body: ({ link }) => [
      h1(
        label("列の構成", "Anatomy of a column"),
      ),
      para(
        label("画面の左端に", "The "),
        link(
          "sidebar",
          label("サイドバー", "sidebar"),
        ),
        label(
          "を配置し、その右に開いているページを順に表示します。",
          " sits at the left. The open pages follow it in order.",
        ),
      ),
      h2(
        label(
          "本文と三点メニュー",
          "Content and column actions",
        ),
      ),
      table(
        [
          label("領域", "Region"),
          label("内容", "Contents"),
          label("スクロール", "Scrolling"),
        ],
        [
          [
            label(
              "三点メニュー",
              "Three-dot menu",
            ),
            label(
              "列の共通操作。右端の列には非表示の操作も表示",
              "Common column actions, with a hide action on the rightmost column",
            ),
            label("固定", "Fixed"),
          ],
          [
            label("本文", "Body"),
            label(
              "ページの内容",
              "Page contents",
            ),
            label(
              "その列の中だけで縦にスクロールする",
              "Scrolls vertically within this column",
            ),
          ],
        ],
      ),
      para(
        label(
          "本文の見出しはページごとに決めます。ロゴとパンくずは画面全体のヘッダーに表示します。",
          "Each page controls its body heading. The full-width header holds the logo and breadcrumbs.",
        ),
      ),
      h2(label("スクロール", "Scrolling")),
      list(
        [
          label(
            "本文は列ごとに縦にスクロールできます。ある列をスクロールしても、隣の列の表示位置は変わりません。",
            "Scroll one page without moving the text in the next.",
          ),
        ],
        [
          label(
            "開いている列が画面に収まらない場合に限り、列の表示領域を横にスクロールできます（",
            "The strip scrolls horizontally when its columns no longer fit (see ",
          ),
          link(
            "share",
            label(
              "列幅と表示列数",
              "Sharing column width",
            ),
          ),
          label("）。", ")."),
        ],
        [
          label(
            "画面全体のスクロールはありません。",
            "The frame stays in the viewport.",
          ),
        ],
      ),
      h2(label("閉じる", "Closing a page")),
      para(
        label(
          "2 列目から右の列には、三点メニューの右隣に閉じるアイコンを表示します。三点メニューの「この列を閉じる」と同じ操作です。最初の列はサイト内の現在地なので、どちらも表示しません。閉じるアイコンは標準で表示し、docChromeInitScript に closeButton: false を渡すと三点メニューの中だけになります。",
          "From the second column on, a close icon sits right of the three-dot menu; it does what the menu's Close column does. The first column is where the reader is in the site, so it has neither. The icon is the standard; pass closeButton: false to docChromeInitScript to keep closing in the menu alone.",
        ),
      ),
      para(
        label(
          "列を閉じると、その列だけが消えます。右側の列は残って左に詰まり、空いた幅は残りの列で分け合います。",
          "Closing a column removes that column alone. The columns to its right stay and move left, and the remaining columns share the freed width.",
        ),
      ),
      table(
        [
          label("操作", "Action"),
          label("列", "Columns"),
          label("URL", "Address"),
        ],
        [
          [
            label(
              "3 列のうち右端を閉じる",
              "Close the last of three",
            ),
            label(
              "列の構成、サイドバー",
              "Anatomy, Sidebar",
            ),
            label(
              "/column/?c=/sidebar/",
              "/column/?c=/sidebar/",
            ),
          ],
          [
            label(
              "3 列のうち間の列を閉じる",
              "Close the middle of three",
            ),
            label(
              "列の構成、標準レイアウトの実装",
              "Anatomy, Using the shell",
            ),
            label(
              "/column/?c=/shell/",
              "/column/?c=/shell/",
            ),
          ],
          [
            label(
              "閉じた直後にブラウザーの「戻る」",
              "Browser Back right after",
            ),
            label(
              "閉じる前の 3 列に戻る",
              "The three columns return",
            ),
            label(
              "/column/?c=/sidebar/,/shell/",
              "/column/?c=/sidebar/,/shell/",
            ),
          ],
          [
            label(
              "最初の列のリンクを選ぶ",
              "Follow a link in the first column",
            ),
            label(
              "2 列目から右がリンク先 1 列に入れ替わる",
              "Everything right of it becomes the destination",
            ),
            label(
              "/column/?c=/share/",
              "/column/?c=/share/",
            ),
          ],
        ],
      ),
      h2(label("URL の形", "The address")),
      para(
        label(
          "パスは最初の列のページです。2 列目から右は、クエリーの c に左から順にサイト内のパスをカンマで並べます。列を開く、閉じる、入れ替えるたびに履歴が 1 つ増えるので、「戻る」と「進む」で列の並びをたどれます。",
          "The path is the first column's page. The columns after it are listed left to right in the c query, as site paths separated by commas. Every open, close or replacement adds one history entry, so Back and Forward walk through the arrangements.",
        ),
      ),
      plainSource(
        [
          label(
            "/column/                     // 列の構成だけ",
            "/column/                     // Anatomy only",
          ),
          label(
            "/column/?c=/sidebar/         // 右にサイドバー",
            "/column/?c=/sidebar/         // Sidebar on the right",
          ),
          label(
            "/column/?c=/sidebar/,/shell/ // さらに右に標準レイアウトの実装",
            "/column/?c=/sidebar/,/shell/ // Followed by Using the shell",
          ),
        ].join("\n"),
      ),
      list(
        [
          label(
            "URL をそのまま共有すると、同じ並びで開きます。",
            "Share the address to open the same arrangement.",
          ),
        ],
        [
          label(
            "c に並べられる列は 12 列までです。それより後ろは開きません。",
            "c opens at most twelve columns; the rest are not opened.",
          ),
        ],
        [
          label(
            "読み込めなかった列は開かず、URL からも外します。再読み込みしても同じ失敗を繰り返しません。",
            "A column that cannot be loaded is left out and dropped from the address, so a reload does not repeat the failure.",
          ),
        ],
      ),
      h2(label("本文の幅", "Text width")),
      para(
        label(
          "文章は列幅にかかわらず、最大幅 48rem で折り返します。画面全体を紹介するページには、2 列分の幅を指定できます（",
          "Prose wraps at a maximum width of 48rem. A page showing a complete screen can request two columns (",
        ),
        code("wide: true"),
        label("）。", ")."),
      ),
    ],
  };

  const openPage: Page = {
    id: "open",
    title: label(
      "右に開く",
      "Opening the next column",
    ),
    group: chapter,
    wide: false,
    body: ({ link }) => [
      h1(
        label(
          "右に開く",
          "Opening the next column",
        ),
      ),
      para(
        label(
          "ページ内のリンクを選ぶと、元のページを開いたまま、右隣の列にリンク先を表示します。次のリンクで試せます：",
          "Follow a link to keep the source page open and place its destination next to it. Try ",
        ),
        link(
          "column",
          label(
            "列の構成",
            "Anatomy of a column",
          ),
        ),
        label("。", "."),
      ),
      h2(label("列の表示順", "Reading order")),
      para(
        label(
          "先に開いたページほど左側に並びます。左隣の列を見ると、どのページから移動したかを確認できます。",
          "Look one column to the left to see the page that led you here.",
        ),
      ),
      para(
        label(
          "元のページを閉じないのは、読む人が比べながら選ぶためです。一覧から 1 件を開いて読み、違えば一覧に戻らずに次の 1 件を選べます。選び直すと右側だけが入れ替わるので、画面にはいま比べている経路だけが残ります。",
          "The source stays open so the reader can choose while comparing: open one item from a list, read it, and if it is not the one, pick the next without going back. Choosing again replaces only what lies to the right, so the screen keeps just the path being compared.",
        ),
      ),
      h2(label("操作と列の変化", "Navigation")),
      table(
        [
          label("操作対象", "Action"),
          label("操作後の表示", "Result"),
        ],
        [
          [
            label(
              "列を開く内部リンク",
              "An internal link that opens a column",
            ),
            label(
              "右隣にリンク先が開きます。すでに列があれば入れ替わり、それより右の列は閉じます。",
              "Replace the column immediately to the right, if present, and close any columns beyond it.",
            ),
          ],
          [
            label(
              "サイドバーの行",
              "Choose a sidebar item",
            ),
            label(
              "最初のページが切り替わり、右側の列はすべて閉じます。",
              "Replace the first page and close the rest.",
            ),
          ],
          [
            label(
              "右端の列の閉じるボタン",
              "Close the last column",
            ),
            label(
              "右端の列が閉じ、左隣の列が広がります。",
              "Remove the last page and give its space back to the remaining pages.",
            ),
          ],
          [
            label(
              "ブラウザーの「戻る」",
              "Use the browser’s Back button",
            ),
            label(
              "直前の列の並びに戻ります。",
              "Restore the preceding strip.",
            ),
          ],
        ],
      ),
      h2(
        label(
          "現在の項目の強調表示",
          "Showing the current item",
        ),
      ),
      list(
        [
          label(
            "サイドバーでは、nav.current が選んだ項目を強調します。単独版のカタログでは、最後に開いた列がその対象です。",
            "The sidebar marks the item selected by nav.current. In the standalone catalog this is the last open page.",
          ),
        ],
        [
          label(
            "ページ内では、右隣の列を開いたリンクを強調します。",
            "A page can mark the link that opened the column next to it.",
          ),
        ],
      ),
      para(
        label(
          "強調する項目はレイアウトで決まります。白黒を反転するか、背景に色を付けるかは、",
          "The system identifies these states. Their appearance comes from the ",
        ),
        link("looks", label("スキン", "skin")),
        label("によって異なります。", "."),
      ),
      h2(
        label(
          "URL による列の復元と共有",
          "Sharing the strip",
        ),
      ),
      para(
        label(
          "URL を共有すると、同じ並びでページを開けます。単独版のカタログでは、次のようにページの識別子を並べます。",
          "Copy the address to reopen the same pages in the same order. The standalone catalog uses these query parameters:",
        ),
      ),
      plainSource(
        [
          label(
            "?p=overview                  // 最初のページだけ",
            "?p=overview                  // First page only",
          ),
          label(
            "?p=overview&c=buttons        // 右に「ボタン」",
            "?p=overview&c=buttons        // Buttons on the right",
          ),
          label(
            "?p=overview&c=buttons,dialog // さらに右に「ダイアログ」",
            "?p=overview&c=buttons,dialog // Followed by Dialog",
          ),
        ].join("\n"),
      ),
      h2(
        label(
          "実装と例",
          "Implementation and example",
        ),
      ),
      para(
        label(
          "この決まりを自分のコードで再現する最小の例は",
          "The smallest example of this rule in your own code is ",
        ),
        link(
          "first-screen",
          label(
            "最初の画面を作る",
            "Build your first screen",
          ),
        ),
        label(
          "です。shell の pages に一覧と詳細を渡し、選び直したら詳細だけを差し替えます。shell に渡せる項目は",
          ": pass the list and the detail to shell's pages, and swap only the detail when the choice changes. What shell accepts is in ",
        ),
        link(
          "shell",
          label(
            "標準レイアウトの実装",
            "Using the shell",
          ),
        ),
        label(
          "に、メニューから一覧、詳細と開き、関連情報をさらに右に開いていく完成例は",
          "; a finished screen that opens a list and a record from a menu, then related items further right, is ",
        ),
        link(
          "tpl-business",
          label(
            "業務アプリ",
            "Business application",
          ),
        ),
        label("にあります。", "."),
      ),
    ],
  };

  const narrowPage: Page = {
    id: "narrow",
    title: label("狭い画面", "Narrow screens"),
    group: chapter,
    wide: false,
    body: ({ link }) => [
      h1(label("狭い画面", "Narrow screens")),
      para(
        label(
          "スマートフォンでも列の順序は同じです。画面幅によって変わるのは、サイドバーの出し方と、一度に表示する列の数の 2 つです。境目は別々で、サイドバーは 1024px、列の数は 960px と 1760px で切り替わります。",
          "The page order stays the same on a phone. Width changes two things with separate breakpoints: the sidebar switches at 1024px, and the number of visible columns at 960px and 1760px.",
        ),
      ),
      table(
        [
          label("画面の幅", "Viewport"),
          label("サイドバー", "Sidebar"),
          label(
            "表示する列の数",
            "Visible columns",
          ),
        ],
        [
          [
            label("960px 未満", "Below 960px"),
            label("引き出すメニュー", "Drawer"),
            "1",
          ],
          [
            label("960〜1023px", "960–1023px"),
            label("引き出すメニュー", "Drawer"),
            label("最大 2", "Up to 2"),
          ],
          [
            label("1024〜1759px", "1024–1759px"),
            label(
              "左端に固定",
              "Pinned on the left",
            ),
            label("最大 2", "Up to 2"),
          ],
          [
            label("1760px 以上", "1760px and up"),
            label(
              "左端に固定",
              "Pinned on the left",
            ),
            label("最大 3", "Up to 3"),
          ],
        ],
      ),
      para(
        label(
          "狭い画面でも列を閉じずに横へ並べたままにするのは、横に戻れば直前の一覧から選び直せるようにするためです。",
          "Columns stay side by side even on a phone, so swiping back returns you to the list you chose from.",
        ),
      ),
      h2(
        label(
          "1024px 未満で変わること",
          "Below 1024px",
        ),
      ),
      list(
        [
          label(
            "画面上部にヘッダーが表示されます。左端にメニューボタン、その右に製品名が並びます。",
            "A bar appears above the strip with a menu button and the product name.",
          ),
        ],
        [
          label(
            "メニューボタンを押すと、サイドバーが左端から開きます。幅は 17rem で、画面幅の 82% が上限です。外側の暗い部分を押すと閉じます。",
            "Open the menu to see a drawer up to 17rem wide, capped at 82% of the viewport. Tap its backdrop to close it.",
          ),
        ],
        [
          label(
            "960px 未満では各列が画面幅いっぱいに表示されます。横にスクロールすると、次の列の先頭で止まります。",
            "Below 960px each column fills the viewport, and the strip snaps to the next page as you scroll.",
          ),
        ],
        [
          label(
            "リンクを選ぶと、右隣に開いた列まで自動でスクロールします。",
            "The catalog brings a newly opened page into view.",
          ),
        ],
      ),
      para(
        label(
          "列の幅の配分については、",
          "For how columns share the width, see ",
        ),
        link(
          "share",
          label(
            "列幅と表示列数",
            "Sharing column width",
          ),
        ),
        label(
          "を参照してください。ブラウザーの幅を 960px 未満に狭めてから",
          ". To try it, narrow the browser below 960px and open ",
        ),
        link(
          "tpl-business",
          label(
            "業務アプリ",
            "Business application",
          ),
        ),
        label(
          "で一覧から 1 件を開くと、詳細が右の列に開き、横に戻ると一覧が残っています。",
          ", then open a record: the detail opens in the next column, and swiping back shows the list still there.",
        ),
      ),
    ],
  };

  const motionPage: Page = {
    id: "motion",
    title: label("アニメーション", "Motion"),
    group: chapter,
    wide: false,
    body: ({ link }) => [
      h1(label("アニメーション", "Motion")),
      para(
        label(
          "ページの開閉や切り替えをアニメーションで示します。操作に応じて、列幅やスクロール位置が次のように変わります。",
          "Column transitions help readers follow a change in position or width.",
        ),
      ),
      table(
        [
          label("操作", "Action"),
          label("表示の変化", "Change"),
        ],
        [
          [
            label("ページを開く", "Open a page"),
            label(
              "新しい列の幅がゼロから広がり、隣の列が狭くなります。",
              "The incoming column expands while neighboring pages give up space.",
            ),
          ],
          [
            label(
              "ページを閉じる",
              "Close a page",
            ),
            label(
              "閉じる列の幅がゼロまで縮み、隣の列が広がります。",
              "The outgoing column shrinks and the remaining pages expand.",
            ),
          ],
          [
            label(
              "同じ列でページを切り替える",
              "Replace a page in place",
            ),
            label(
              "列幅を保ったまま、表示内容だけが切り替わります。",
              "The content changes within the existing width.",
            ),
          ],
          [
            label(
              "サイドバーを折りたたむ",
              "Fold the sidebar",
            ),
            label(
              "サイドバーが細くなり、ページの表示領域が広がります。",
              "The sidebar narrows and the open pages gain room.",
            ),
          ],
          [
            label(
              "表示列数を超えてページを開く",
              "Open a page beyond capacity",
            ),
            label(
              "新しく開いた列まで横にスクロールします。",
              "The strip scrolls to the new column.",
            ),
          ],
        ],
      ),
      h2(
        label(
          "アニメーションの速さ",
          "Transition speed",
        ),
      ),
      para(
        label(
          "アニメーションの種類はレイアウトで決まり、速さは",
          "The system defines the movement and the ",
        ),
        link("looks", label("スキン", "skin")),
        label(
          "で設定します。既定のスキンでは短いアニメーションを使います。",
          " sets its timing. Monochrome uses short transitions.",
        ),
      ),
      para(
        label(
          `どの部品も同じ 5 つの値で動くので、ボタンの反応、メニューの開閉、列の移動の速さがそろいます。スキンはこれを CSS 変数 ${cssVar("motion-quick")} などとして出し、スキンを受け取らない部品も同じ変数を読みます。`,
          `Every part moves by the same five values, so a button, a menu and a column glide keep one pace. The skin publishes them as CSS variables (${cssVar("motion-quick")} and so on), which parts that take no skin read too.`,
        ),
      ),
      table(
        [
          label("値", "Token"),
          label("既定", "Default"),
          label("使う所", "Used for"),
        ],
        [
          [
            code("quick"),
            ".1s",
            label(
              "ホバー、押下、矢印の回転、開閉",
              "Hover, press, a chevron turning, a disclosure",
            ),
          ],
          [
            code("arrive"),
            ".2s",
            label(
              "ページや列が入る、列への移動、サイドバー",
              "A page or column arriving, the strip glide, the sidebar",
            ),
          ],
          [
            code("leave"),
            ".16s",
            label(
              "閉じる・消える",
              "Closing, going away",
            ),
          ],
          [
            code("swap"),
            ".12s",
            label(
              "同じ場所での入れ替え",
              "Content replaced in place",
            ),
          ],
          [
            code("ease"),
            "cubic-bezier(.2,.7,.2,1)",
            label(
              "速く始まり、最後だけ減速する。等速（linear）は使いません。",
              "Starts fast and eases out; never linear.",
            ),
          ],
        ],
      ),
      h2(
        label(
          "動きを減らす設定",
          "Reduced motion",
        ),
      ),
      para(
        label(
          "OS で「視差効果を減らす」が有効な場合、列はアニメーションなしで開閉します。",
          "When the reader requests reduced motion, the layout suppresses animated transitions.",
        ),
      ),
    ],
  };
  const headerActions: Page = {
    id: "header-actions",
    title: label(
      "ヘッダーと列の操作",
      "Headers and column actions",
    ),
    group: chapter,
    wide: true,
    body: ({ assetBase }) => [
      h1(
        label(
          "ヘッダーと列の操作",
          "Headers and column actions",
        ),
      ),
      para(
        label(
          "plggstrap のドキュメントでは、全幅ヘッダーと列内の三点メニューを標準とします。ロゴは通常色で表示し、パンくずがあるときは › でつなぎます。列の本文には任意の見出しを置けます。共通のタイトル帯や横罫線は設けません。",
          "plggstrap documentation uses a full-width header and a three-dot menu in each column. The logo keeps its normal colors and joins the breadcrumb trail with › when one is present. Content can provide its own heading. Columns use a continuous surface without a separate title bar.",
        ),
      ),
      para(
        label(
          "ヘッダーの組み方を切り替え、右上の三点メニュー（⋯）で列の共通操作を試せます。",
          "Switch header layouts and use the three-dot menu (⋯) at the upper right to try the shared column actions. The demo is in Japanese.",
        ),
      ),
      el(
        "iframe",
        [
          attr(
            "src",
            assetBase + "header-layout-demo.html",
          ),
          attr(
            "title",
            label(
              "ヘッダー構成と列の操作のデモ",
              "Header layouts and column actions demo",
            ),
          ),
          attr("allow", "clipboard-write"),
          attr(
            "style",
            "width:100%;height:560px;border:0",
          ),
        ],
        [],
      ),
      h2(
        label(
          "比較デモのヘッダー構成",
          "Header layouts in the demo",
        ),
      ),
      list(
        [
          label(
            "全幅ヘッダー。ロゴとパンくずを最上段に並べます。三点メニューは詳細列に適用します。",
            "Full-width header. The top bar holds the logo and breadcrumbs. Its menu applies to the detail column.",
          ),
        ],
        [
          label(
            "列ごとのヘッダー。サイドバー、本文列、詳細列のヘッダーを同じ高さにそろえます。三点メニューはその列に適用します。",
            "Column headers. The sidebar, main column, and detail column share a header height. Each menu applies to its own column.",
          ),
        ],
        [
          label(
            "本文側の共通ヘッダー。ロゴはサイドバー、パンくずと三点メニューは本文側の上段に置きます。",
            "Shared content header. The logo stays in the sidebar, while the breadcrumbs and menu share a bar above the content.",
          ),
        ],
        [
          label(
            "全幅と列の二段ヘッダー（標準）。上段にロゴとパンくずを置きます。各列の右上には三点メニューを添え、見出しの有無や体裁は本文側で決めます。",
            "Two-tier header (standard). The top bar holds the logo and breadcrumbs. Each column gets a three-dot menu, while its content controls whether and how to show a heading.",
          ),
        ],
      ),
      h2(
        label(
          "見出しを出さない列",
          "Columns without headings",
        ),
      ),
      para(
        label(
          "本文の見出しと、パンくずで使うページ名は別に指定できます。見出しがなくてもページ名があればパンくずに表示し、ページ名もない場合はその項目を省きます。デモで詳細列の 3 通りを切り替えられます。",
          "The body heading and the name used in breadcrumbs are independent. Breadcrumbs can show a page name without a body heading. When the page has no name, its breadcrumb is omitted. The preview shows all three states for the detail column.",
        ),
      ),
      h2(
        label(
          "標準化する操作",
          "Standard column actions",
        ),
      ),
      list(
        [
          label(
            "カラムを閉じる。右端の列を閉じます。比較デモでは残ったメニューから使用例の列を再表示できます。",
            "Close column. Close the rightmost column. In the preview, restore the example column from the remaining menu.",
          ),
        ],
        [
          label(
            "コンテンツをコピー。対象列の本文をプレーンテキストとしてコピーします。",
            "Copy content. Copy the selected column’s body as plain text.",
          ),
        ],
        [
          label(
            "リンクをコピー。対象のドキュメントへの URL をコピーします。",
            "Copy link. Copy a URL that points to the relevant documentation.",
          ),
        ],
      ),
    ],
  };
  return [
    layoutRules,
    headerActions,
    columnPage,
    openPage,
    narrowPage,
    motionPage,
  ];
};
