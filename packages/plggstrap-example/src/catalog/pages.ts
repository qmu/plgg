import {
  gettingStarted,
  extending,
  scheduledExample,
} from "./guideChapter.ts";
import { type Locale, labels } from "./locale.ts";
import { type SoftStr, some, none } from "plgg";
import {
  button,
  textLink,
  textInput,
  textArea,
  selectInput,
  checkbox,
  breadcrumb,
  toast,
  themeToggle,
  languageMenu,
  connectorMenu,
  headingAnchor,
  docPager,
  hero,
  propertyList,
  propertyRow,
  choice,
  entry,
  toggle,
  btnClass,
  btnPrimaryClass,
  btnLinkClass,
  btnDangerClass,
  actionsClass,
  formClass,
  cssVar,
  cssVarRef,
  docClass,
} from "plggstrap";
import {
  neutrals,
  semanticRoles,
  variants,
} from "plggstrap/style";
import {
  el,
  text,
  attr,
  onClick,
} from "plgg-view";
import { type Msg, msg } from "./model.ts";
import {
  type Node,
  h1,
  h2,
  h3,
  para,
  code,
  list,
  source,
  example,
  row,
  table,
  screen,
  tokenSwatches,
  referenceSections,
} from "./parts.ts";
import { type Page } from "./page.ts";
import { layoutChapter } from "./layoutChapter.ts";
import { componentIndex } from "./componentIndex.ts";
import { componentCategoryPages } from "./componentCategories.ts";
import { contactFormPage } from "./contactFormPage.ts";
import { componentPages } from "./componentPages.ts";

export type { Page } from "./page.ts";

/** A plain hook-styled button, for the three weights. */
const plain = (
  label: SoftStr,
  klass: SoftStr,
  on: Msg,
  disabled: boolean,
): Node =>
  el(
    "button",
    [
      attr("type", "button"),
      attr("class", klass),
      ...(disabled
        ? [attr("disabled", "")]
        : [onClick<Msg>(on)]),
    ],
    [text(label)],
  );

const makePages = (
  locale: Locale,
): ReadonlyArray<Page> => {
  const label = labels(locale);
  const overview: Page = {
    id: "overview",
    title: "plggstrap",
    group: label("はじめに", "Getting started"),
    wide: false,
    body: ({ link }) => [
      h1("plggstrap"),
      para(
        label(
          "plggstrap は、コンテンツを横並びで表示する UI フレームワークです。このガイドも plggstrap で実装されています。",
          "plggstrap is a UI framework that lays content out side by side. This guide is implemented in plggstrap.",
        ),
      ),
      para(
        label("たとえば", "For example, click "),
        link(
          "buttons",
          label("このリンク", "this link"),
        ),
        label(
          "をクリックすると、「ボタン」のページが右側に開きます。さらにクリックすると、列が増えます。スマートフォンの場合、1 列表示になります。",
          " and the Buttons page opens on the right. Click further and more columns appear. On a phone, one column is shown at a time.",
        ),
      ),
      para(
        label(
          "より多くの情報を、前後のつながりがわかる形でワイドに表示し、AI と文脈を視覚的に共有する",
          "The ",
        ),
        link("aims", label("ねらい", "aim")),
        label(
          "があります。",
          " is to show more information widely, in a way that keeps what came before and after in view, and to share context visually with AI.",
        ),
      ),
      h2(label("ガイドの構成", "Guide contents")),
      para(
        link(
          "layout",
          label("レイアウト", "Layout"),
        ),
        label(
          "では、列を単位として画面をどう組み立てるかを、言葉で仕様として定めます。列の並べ方や開き方の一つひとつに、読む人の視線と理解をどう導くかという理由を添えています。",
          " defines in words how a screen is built from columns. Each rule for arranging and opening columns comes with its reason: how it guides the reader's eye and understanding.",
        ),
      ),
      para(
        label("", "Then "),
        link("skins", label("スキン", "Skins")),
        label(
          "では、色や文字、罫線のように、変数として差し替えられるデザインの観点を一覧します。レイアウトはそのままに、外観だけを変えられます。",
          " lists the aspects of design that can be swapped as variables, such as colors, type and rules. The look changes while the layout stays.",
        ),
      ),
      para(
        link(
          "components",
          label("コンポーネント", "Components"),
        ),
        label(
          "では、ボタンや入力欄など、機能ごとの参照実装を実際に動く形で一覧します。",
          " lists the reference implementations of each function, such as buttons and fields, in working form.",
        ),
      ),
      para(
        label(
          "手を動かして始めるなら、",
          "To start hands-on, go to ",
        ),
        link(
          "start",
          label("インストール", "Installation"),
        ),
        label(
          "へ進んでください。店舗一覧から詳細を右に開く画面を作ります。",
          ". It builds a screen that opens a store's details to the right of the list.",
        ),
      ),
    ],
  };

  const rules: Page = {
    id: "rules",
    title: label(
      "既定のスキン：モノトーン",
      "The monochrome skin",
    ),
    group: label("スキン", "Skins"),
    wide: false,
    body: ({ link }) => [
      h1(
        label(
          "既定のスキン：モノトーン",
          "The monochrome skin",
        ),
      ),
      para(
        label(
          "スキンを指定しない場合は、モノトーンが適用されます。ここでは罫線や角の形、強調表示、アニメーションの特徴を説明します。変更方法は、",
          "Monochrome is the default skin. To change its rules, see ",
        ),
        link(
          "looks",
          label(
            "スキンを差し替える",
            "Switching skins",
          ),
        ),
        label("を参照してください。", "."),
      ),
      para(
        label(
          "各項目の値は、「スキンを差し替える」ページの「フィールドと値」の表で、ソフトと並べて確認できます。",
          "Every value is listed beside Soft's in the Fields and values table on Switching skins.",
        ),
      ),
      h2(label("罫線の色", "Rules and borders")),
      para(
        label(
          "モノトーンでは、primary-border の罫線で領域を区切ります。",
          "Monochrome separates regions with the primary-border token for rules.",
        ),
      ),
      h2(label("ボタンと枠の形", "Corners")),
      para(
        label(
          "ボタン、入力欄、列の角は丸めません。例外は、",
          "Buttons, inputs and columns have square corners. The ",
        ),
        link(
          "theme",
          label(
            "テーマ切り替え",
            "Appearance toggle",
          ),
        ),
        label(
          "と列を左右に送るボタンです。どちらも列の上に重ねて表示するため、丸い形を使います。",
          " and the carousel controls are round.",
        ),
      ),
      h2(
        label("白黒の反転による強調", "Emphasis"),
      ),
      para(
        label(
          "サイドバーの現在の項目、右隣の列を開いたリンク、トップページのロゴは、文字の部分だけ白黒を反転します。ポインターを合わせた行には薄い背景色を付けます。アクセントカラーは使いません。",
          "The active sidebar item and the link leading to the next column reverse ink and background around their text. Hovering over a row adds a light background.",
        ),
      ),
      h2(label("アニメーションの長さ", "Timing")),
      para(
        label(
          "列の開閉や切り替えのアニメーションは短めです。各操作に対応する動きは、",
          "Opening a column takes a short transition. Read about the movements in ",
        ),
        link(
          "layout",
          label(
            "レイアウトの基本",
            "Layout basics",
          ),
        ),
        label("で定義しています。", "."),
      ),
      para(
        label(
          "列幅の決め方については、",
          "For width calculations, see ",
        ),
        link(
          "share",
          label(
            "列幅と表示列数",
            "Sharing column width",
          ),
        ),
        label("を参照してください。", "."),
      ),
    ],
  };

  const looks: Page = {
    id: "looks",
    title: label(
      "スキンを差し替える",
      "Switching skins",
    ),
    group: label("スキン", "Skins"),
    wide: false,
    body: ({ model, link }) => [
      h1(
        label(
          "スキンを差し替える",
          "Switching skins",
        ),
      ),
      para(
        label(
          "スキンでは、罫線とその色の役割、角の丸み、強調の仕方、フォント、余白、影、アニメーションの速さを設定します。同じレイアウトのまま、画面の外観を変更できます。",
          "A skin sets the rules, corners, type, emphasis and timing across the screen. Try both skins on the same layout.",
        ),
      ),
      para(
        label(
          "kitCss(theme, appearance) は、寸法と構造を定める kitSystemCss(theme) に、配色とスキンを出力する kitAppearanceCss(theme, appearance) を続けたものです。実行中にスキンを切り替えるには、この 2 枚を順に読み込み、2 枚目を差し替えます。",
          "kitCss(theme, appearance) combines the metrics and structure from kitSystemCss(theme) with the palette and skin from kitAppearanceCss(theme, appearance). To switch skins at run time, install the two sheets in that order and replace the second.",
        ),
      ),
      h2(label("切り替えてみる", "Try a skin")),
      example(
        row(
          plain(
            label(
              "モノトーン（既定）",
              "Monochrome (default)",
            ),
            model.look === "monochrome"
              ? `${btnClass} ${btnPrimaryClass}`
              : btnClass,
            msg.setLook("monochrome"),
            false,
          ),
          plain(
            label("ソフト", "Soft"),
            model.look === "soft"
              ? `${btnClass} ${btnPrimaryClass}`
              : btnClass,
            msg.setLook("soft"),
            false,
          ),
        ),
        para(
          label(
            "スキンを選ぶと、罫線の色、角の丸み、強調表示、フォント、アニメーションの速さが変わります。列の位置や幅、開閉時の動きは共通です。",
            "Switch skins and compare the borders and the selected button. The columns stay in the same order and share the same space.",
          ),
        ),
      ),
      h2(
        label(
          "各スキンに共通するレイアウト",
          "What the skins share",
        ),
      ),
      list(
        [
          label(
            "画面左にサイドバー、その右にページの列を配置します。",
            "The sidebar sits to the left of the open pages.",
          ),
        ],
        [
          label(
            "各列にはヘッダーと本文があり、本文は列ごとにスクロールできます。",
            "Each page has a header and an independently scrolling body.",
          ),
        ],
        [
          label(
            "表示領域の幅を各ページに配分します。列は開くときに広がり、閉じるときに縮みます（",
            "Pages share the available width (see ",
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
            "現在のページに対応する項目と、右隣の列を開いたリンクを強調表示します。",
            "The current page and the link leading to its neighbor have a distinct state.",
          ),
        ],
      ),
      h2(
        label(
          "スキンごとの表示の違い",
          "How the skins differ",
        ),
      ),
      table(
        [
          label("項目", "Setting"),
          label("モノトーン", "Monochrome"),
          label("ソフト", "Soft"),
        ],
        [
          [
            label("線の色", "Rules"),
            "primary-border",
            label("薄い灰色", "Muted border"),
          ],
          [
            label("角", "Corners"),
            label("丸めない", "Square"),
            label("丸める", "Rounded"),
          ],
          [
            label("選択状態の強調", "Selection"),
            label("白黒を反転", "Inverted text"),
            label(
              "薄い背景色",
              "Tinted background",
            ),
          ],
          [
            label(
              "列に重ねる要素の影",
              "Overlay shadows",
            ),
            label("薄い影", "Light"),
            label("濃い影", "Stronger"),
          ],
          [
            label("文字", "Typography"),
            "Inter / Noto Sans JP",
            label(
              "OS の標準フォント",
              "System font",
            ),
          ],
          [
            label("アニメーション", "Motion"),
            label("速い", "Quick"),
            label("ゆっくり", "Slower"),
          ],
        ],
      ),
      h2(label("書き方", "Usage")),
      para(
        label(
          "スキンはデータとして定義します。既定のスキンをコピーし、変更したい項目だけを上書きできます。",
          "A skin is a value. Start with an existing skin and override the properties you need.",
        ),
      ),
      source(
        [
          'import { kitCss, monochrome } from "plggstrap";',
          "",
          label(
            "// 既定（モノトーン）",
            "// Default skin",
          ),
          "kitCss(theme);",
          "",
          label(
            "// 自分のスキン",
            "// Custom skin",
          ),
          "kitCss(theme, {",
          "  ...monochrome,",
          '  radius: "6px",',
          '  rule: "border",',
          "});",
        ].join("\n"),
      ),
      para(
        label(
          "モノトーンの設定については、",
          "For the default values, see ",
        ),
        link(
          "rules",
          label(
            "既定のスキン",
            "The monochrome skin",
          ),
        ),
        label(
          "を参照してください。これらの設定はスキンごとに変更できます。",
          ".",
        ),
      ),
      h2(
        label(
          "フィールドと値",
          "Fields and values",
        ),
      ),
      para(
        label(
          "2 つのスキンの全フィールドの値です。current・hover・press は「背景 / 文字」の色の役割です。色の役割の名前は",
          "Every field of the two skins. current, hover and press read as fill / ink color roles; the role names are listed in ",
        ),
        link("colors", label("色", "Colors")),
        label("で確認できます。", "."),
      ),
      table(
        [
          label("フィールド", "Field"),
          label("モノトーン", "Monochrome"),
          label("ソフト", "Soft"),
        ],
        [
          [
            code("font"),
            "Inter, Noto Sans JP, \u2026",
            "system-ui, \u2026",
          ],
          [
            code("mono"),
            "ui-monospace, \u2026",
            "ui-monospace, \u2026",
          ],
          [code("size"), "15px", "15px"],
          [code("leading"), "1.75", "1.7"],
          [
            code("rule"),
            "primary-border",
            "border",
          ],
          [code("hairline"), "border", "border"],
          [code("ruleWidth"), "1px", "1px"],
          [code("radius"), "0", ".5rem"],
          [
            code("current"),
            "primary-base / surface",
            "primary-surface / primary-text",
          ],
          [
            code("hover"),
            "surface-2 / text",
            "surface-2 / text",
          ],
          [
            code("press"),
            "surface-2 / text",
            "surface-2 / text",
          ],
          [code("head"), "3rem", "3.25rem"],
          [code("gutter"), "1.25rem", "1rem"],
          [
            code("page"),
            "2rem 2.5rem 3rem",
            "1.75rem 2rem 3rem",
          ],
          [
            code("elevation"),
            "0 2px 10px rgba(0,0,0,.22)",
            "0 8px 28px rgba(0,0,0,.16)",
          ],
          [code("quick"), ".1s", ".14s"],
          [code("arrive"), ".2s", ".26s"],
          [code("leave"), ".16s", ".2s"],
          [code("swap"), ".12s", ".16s"],
          [
            code("ease"),
            "cubic-bezier(.2,.7,.2,1)",
            "cubic-bezier(.22,1,.36,1)",
          ],
        ],
      ),
    ],
  };

  const colors: Page = {
    id: "colors",
    title: label("色", "Colors"),
    group: label("スキン", "Skins"),
    wide: false,
    body: ({ link }) => [
      h1(label("色", "Colors")),
      para(
        label(
          "色には用途に応じた名前が付いています。ライトテーマとダークテーマで名前は共通ですが、対応する色の値が変わります。画面左下の",
          "Colors have names that describe their roles. The same token resolves to different values in light and dark mode. Try the ",
        ),
        link(
          "theme",
          label(
            "テーマ切り替え",
            "Appearance toggle",
          ),
        ),
        label(
          "を押すと、このページの色見本にも反映されます。",
          " to see the swatches change.",
        ),
      ),
      para(
        label(
          "ブランドの配色を使うときは、ライト・ダーク両方の値を asPalette で検証し、schemeCssOf で CSS にします。contrastRatio で文字と背景の組み合わせも確認できます。",
          "For a brand palette, validate both schemes with asPalette and emit the CSS with schemeCssOf. Use contrastRatio to check a text color against its background.",
        ),
      ),
      para(
        label(
          "色の値はテーマのパレットが決めます。スキンは、どの役割の色を線や強調に使うかを選ぶだけです。たとえばモノトーンの枠線は primary-border、ソフトの枠線は border を使います。参照：",
          "The theme's palette sets the color values; a skin only chooses which roles its lines and emphasis use. Monochrome frames with primary-border, for example, and Soft with border.",
        ),
        link(
          "looks",
          label(
            "スキンのフィールドと値",
            "A skin's fields",
          ),
        ),
        "。",
      ),
      h2(label("無彩色", "Neutrals")),
      tokenSwatches(neutrals),
      ...semanticRoles.flatMap((role) => [
        h2(role),
        tokenSwatches(
          variants.map(
            (variant) => `${role}-${variant}`,
          ),
        ),
      ]),
      h2(label("使い方", "Usage")),
      source(
        [
          'import { cssVarRef } from "plggstrap";',
          "",
          '`color:${cssVarRef("text")}`',
          "// → color:" + cssVarRef("text"),
        ].join("\n"),
      ),
    ],
  };

  const type: Page = {
    id: "type",
    title: label("文字", "Typography"),
    group: label("スキン", "Skins"),
    wide: false,
    body: () => [
      h1(label("文字", "Typography")),
      para(
        label(
          "フォントと大きさはスキンの font・mono・size・leading で決まります。モノトーンでは本文が Inter と Noto Sans JP、15px、行の高さ 1.75 です。ソフトは OS の標準フォントで、行の高さが 1.7 です。",
          "Type comes from the skin's font, mono, size and leading. Monochrome sets Inter and Noto Sans JP at 15px with a 1.75 line height; Soft uses the system font with 1.7.",
        ),
      ),
      para(
        label(
          "ページ内の見出しと本文の表示例です。見出しは太さで区別し、段落は読みやすい幅で折り返します。",
          "Compare headings, paragraphs and code at the column width you are using.",
        ),
      ),
      example(
        h1(
          label(
            "見出し 1 — ページの名前",
            "Heading 1 — Page title",
          ),
        ),
        para(
          label(
            "見出し 1 の直後の段落はページの説明として扱い、本文よりも薄い色で表示します。",
            "A paragraph immediately following the first heading serves as a lead, in a muted color.",
          ),
        ),
        h2(
          label(
            "見出し 2 — 章",
            "Heading 2 — Section",
          ),
        ),
        para(
          label(
            "本文の行の高さは文字サイズの 1.75 倍、文字サイズは 15px です。",
            "Body text here uses a 15px font and a line height of 1.75. Inline ",
          ),
          code("code"),
          label(
            " は等幅フォントと薄い背景色で表示します。",
            " uses a monospaced font on a tinted background.",
          ),
        ),
        h3(
          label(
            "見出し 3 — 節",
            "Heading 3 — Subsection",
          ),
        ),
        list(
          [
            label(
              "箇条書きの 1 つ目",
              "First list item",
            ),
          ],
          [
            label(
              "箇条書きの 2 つ目",
              "Second list item",
            ),
          ],
        ),
      ),
      h2(label("表", "Type scale")),
      table(
        [
          label("役割", "Role"),
          label("大きさ", "Size"),
          label("太さ", "Weight"),
        ],
        [
          [
            label("見出し 1", "Heading 1"),
            "1.375rem",
            "600",
          ],
          [
            label("見出し 2", "Heading 2"),
            "1.0625rem",
            "600",
          ],
          [
            label("見出し 3", "Heading 3"),
            "0.9375rem",
            "600",
          ],
          [label("本文", "Body"), "15px", "400"],
        ],
      ),
    ],
  };

  const metrics: Page = {
    id: "metrics",
    title: label("寸法", "Dimensions"),
    group: label("レイアウト", "Layout"),
    wide: false,
    body: ({ link }) => [
      h1(label("寸法", "Dimensions")),
      para(
        label(
          "標準レイアウトで使用する主な寸法を示します。",
          "These dimensions apply to the standard shell.",
        ),
      ),
      table(
        [
          label("項目", "Element"),
          label("寸法", "Dimensions"),
          label("適用箇所", "Where it applies"),
        ],
        [
          [
            label(
              "サイドバーの幅",
              "Sidebar width",
            ),
            "256px",
            label(
              "標準レイアウト",
              "The standard shell",
            ),
          ],
          [
            label(
              "折りたたみ時のサイドバー幅",
              "Folded sidebar width",
            ),
            "3rem",
            label(
              "標準レイアウト",
              "The standard shell",
            ),
          ],
          [
            label(
              "既定スキンのヘッダーの高さ",
              "Default skin header height",
            ),
            "3rem",
            label("すべての列", "All columns"),
          ],
          [
            label(
              "本文の最大幅",
              "Maximum text width",
            ),
            "48rem",
            label("ページ本文", "Page body"),
          ],
          [
            label(
              "2 列になる画面幅",
              "Threshold for two columns",
            ),
            label("960px 以上", "960px and up"),
            label(
              "列幅と表示列数",
              "Sharing column width",
            ),
          ],
          [
            label(
              "3 列になる画面幅",
              "Threshold for three columns",
            ),
            label("1760px 以上", "1760px and up"),
            label(
              "列幅と表示列数",
              "Sharing column width",
            ),
          ],
        ],
      ),
      para(
        label(
          "画面幅と列数の関係については、",
          "For the effect of screen width, see ",
        ),
        link(
          "share",
          label(
            "列幅と表示列数",
            "Sharing column width",
          ),
        ),
        label("を参照してください。", "."),
      ),
    ],
  };

  const buttons: Page = {
    id: "buttons",
    title: label("ボタン", "Buttons"),
    group: label(
      "コンポーネント：操作",
      "Components · Actions",
    ),
    wide: false,
    body: ({ model, link }) => [
      h1(label("ボタン", "Buttons")),
      para(
        label(
          "通常の操作には枠線のみのボタン、主要な操作には塗りつぶしたボタン、削除には赤い枠線のボタンを使います。ボードの片隅に置く控えめな操作には、リンクのように見えるボタンを使います。面の右下の角に留めるときは btn-corner を足し、先にある部品は --corner-right で避けます。",
          "Use an outlined button for a routine action, a filled button for the primary action and the danger style for deletion. A quiet action tucked into a board's corner uses the link-styled button. Add btn-corner to pin it to the surface's bottom-right corner; --corner-right moves it clear of what already sits there.",
        ),
      ),
      example(
        row(
          plain(
            label("通常", "Standard"),
            btnClass,
            msg.press(),
            false,
          ),
          plain(
            label("主要な操作", "Primary"),
            `${btnClass} ${btnPrimaryClass}`,
            msg.press(),
            false,
          ),
          plain(
            label("削除", "Delete"),
            `${btnClass} ${btnDangerClass}`,
            msg.openDialog(),
            false,
          ),
          plain(
            label("リセット", "Reset"),
            `${btnClass} ${btnLinkClass}`,
            msg.press(),
            false,
          ),
          plain(
            label("無効", "Disabled"),
            btnClass,
            msg.press(),
            true,
          ),
        ),
        para(
          label(
            `押した回数：${model.presses}`,
            `Presses: ${model.presses}`,
          ),
        ),
      ),
      para(
        label(
          "「削除」を押すと、確認用の",
          "Choose Delete to open a ",
        ),
        link(
          "dialog",
          label(
            "ダイアログ",
            "Confirmation dialog",
          ),
        ),
        label("が開きます。", "."),
      ),
      ...referenceSections(label, {
        imports:
          'import { button, btnClass, btnPrimaryClass, btnDangerClass, btnLinkClass, btnCornerClass, actionsClass } from "plggstrap";',
        props: [
          {
            name: "label",
            type: "SoftStr",
            role: label(
              "ボタンの文字。",
              "The button's text.",
            ),
          },
          {
            name: "onPress",
            type: "Msg",
            role: label(
              "押したときに送るメッセージ。",
              "The message sent when pressed.",
            ),
          },
          {
            name: "disabled",
            type: "boolean",
            role: label(
              "true にすると押せなくなります。",
              "true makes it unpressable.",
            ),
          },
          {
            name: "variant",
            type: '"primary" | "outline" | "link"',
            role: label(
              "省略可。主要な操作は primary、控えめな操作は link です。",
              "Optional; primary for the main action, link for a quiet one.",
            ),
          },
        ],
        app: [
          label(
            "ボタンは状態を持ちません。押した結果はアプリのモデルに残します。上の見本では、押した回数を model.presses に数えています。",
            "A button keeps no state; the result of pressing lives in your model. The sample above counts presses in model.presses.",
          ),
          label(
            "onPress のメッセージを update で受け、モデルを更新します。保存や削除のように副作用がある操作は、update が返すコマンドで行います。",
            "Handle the onPress message in update. Side effects such as saving or deleting go in the command update returns.",
          ),
          label(
            "button() を使わず自分で <button> を書く場合は、class に btnClass（主要な操作なら btnPrimaryClass、削除なら btnDangerClass も）を付けます。",
            "If you write a <button> yourself, give it btnClass, plus btnPrimaryClass for the main action or btnDangerClass for deletion.",
          ),
        ],
      }),
      h2(
        label("ボタンの実装例", "Primary button"),
      ),
      para(
        code("button"),
        label(
          " は、主要な操作に使うボタンを 1 つ返します。",
          " renders a primary action button.",
        ),
      ),
      example(
        button<Msg>({
          label: label("保存する", "Save"),
          onPress: msg.toast("success"),
          disabled: false,
        }),
      ),
      source(
        [
          "button({",
          label(
            '  label: "保存する",',
            '  label: "Save",',
          ),
          "  onPress: save,",
          "  disabled: false,",
          "})",
        ].join("\n"),
      ),
      h2(
        label(
          "複数のボタンの配置",
          "Grouping buttons",
        ),
      ),
      para(
        label(
          "複数のボタンを横に並べるには、",
          "To place actions side by side, put them inside a container with ",
        ),
        code("actionsClass"),
        label(" の中に配置します。", "."),
      ),
      example(
        el(
          "div",
          [attr("class", actionsClass)],
          [
            plain(
              label("保存", "Save"),
              `${btnClass} ${btnPrimaryClass}`,
              msg.toast("success"),
              false,
            ),
            plain(
              label("キャンセル", "Cancel"),
              btnClass,
              msg.press(),
              false,
            ),
          ],
        ),
      ),
    ],
  };

  const fields: Page = {
    id: "fields",
    title: label("入力欄", "Form fields"),
    group: label(
      "コンポーネント：入力",
      "Components · Input",
    ),
    wide: false,
    body: ({ model, link }) => [
      h1(label("入力欄", "Form fields")),
      para(
        label(
          "入力欄の上にラベルを表示します。入力欄にフォーカスが移ると、枠線が太くなります。",
          "Labels appear above the fields. Move focus between them to see the focus indicator.",
        ),
      ),
      example(
        el(
          "div",
          [attr("class", formClass)],
          [
            textInput<Msg>({
              name: "cat-name",
              label: label("名前", "Name"),
              value: model.name,
              placeholder: some(
                label(
                  "例：ACME storefront",
                  "e.g. ACME storefront",
                ),
              ),
              error:
                model.name.length > 24
                  ? some(
                      label(
                        "24 文字以内で入力してください",
                        "Use at most 24 characters.",
                      ),
                    )
                  : none(),
              disabled: false,
              onInput: msg.setName,
            }),
            selectInput<Msg>({
              name: "cat-role",
              label: label("種類", "Billing"),
              value: model.role,
              options: [
                {
                  value: "fixed",
                  label: label(
                    "固定額",
                    "Fixed price",
                  ),
                },
                {
                  value: "tm",
                  label: label(
                    "時間精算",
                    "Time and materials",
                  ),
                },
                {
                  value: "retainer",
                  label: label("月額", "Monthly"),
                },
              ],
              error: none(),
              disabled: false,
              onChange: msg.setRole,
            }),
            textArea<Msg>({
              name: "cat-note",
              label: label("メモ", "Notes"),
              value: model.note,
              placeholder: some(
                label(
                  "メモを入力",
                  "Enter a note",
                ),
              ),
              error: none(),
              disabled: false,
              onInput: msg.setNote,
            }),
            checkbox<Msg>({
              name: "cat-agree",
              label: label(
                "関係者に知らせる",
                "Notify participants",
              ),
              checked: model.agree,
              disabled: false,
              onToggle: msg.toggleAgree(),
            }),
            el(
              "div",
              [attr("class", actionsClass)],
              [
                plain(
                  label("保存", "Save"),
                  `${btnClass} ${btnPrimaryClass}`,
                  msg.save(),
                  false,
                ),
              ],
            ),
          ],
        ),
        para(
          model.saved === ""
            ? label(
                "まだ保存していません。",
                "Nothing saved yet.",
              )
            : label(
                `保存した内容：${model.saved}`,
                `Saved: ${model.saved}`,
              ),
        ),
      ),
      para(
        label(
          "名前に 25 文字以上入力すると、エラーメッセージが表示されます。保存すると",
          "Enter more than 24 characters to see the validation message. Saving displays a notification like those in ",
        ),
        link(
          "toasts",
          label("トースト", "Toasts"),
        ),
        label("が表示されます。", "."),
      ),
      ...referenceSections(label, {
        imports:
          'import { textInput, selectInput, textArea, checkbox, formClass } from "plggstrap";',
        props: [
          {
            name: "name",
            type: "SoftStr",
            role: label(
              "フォームでの名前。ラベルとの関連付けにも使います。",
              "The form name, also used to tie the label to the field.",
            ),
          },
          {
            name: "label",
            type: "SoftStr",
            role: label(
              "欄の上に出すラベル。",
              "The label shown above the field.",
            ),
          },
          {
            name: "value",
            type: "SoftStr",
            role: label(
              "いまの値。モデルから渡します。",
              "The current value, from your model.",
            ),
          },
          {
            name: "placeholder",
            type: "Option<SoftStr>",
            role: label(
              "空のときの例示。不要なら none()。",
              "A hint while empty; none() for none.",
            ),
          },
          {
            name: "error",
            type: "Option<SoftStr>",
            role: label(
              "検証の結果。some(文) で欄の下に表示し、欄を誤りとして読み上げます。",
              "The validation result: some(text) shows it under the field and marks the field invalid.",
            ),
          },
          {
            name: "disabled",
            type: "boolean",
            role: label(
              "true にすると入力できなくなります。",
              "true locks the field.",
            ),
          },
          {
            name: "onInput",
            type: "(value) => Msg",
            role: label(
              "入力のたびに送るメッセージ。selectInput は onChange、checkbox は checked と onToggle です。",
              "The message sent on each input. selectInput takes onChange; checkbox takes checked and onToggle.",
            ),
          },
        ],
        app: [
          label(
            "入力中の値はアプリのモデルに持ちます。上の見本では model.name、model.role、model.note、model.agree です。",
            "Keep the values in your model; the sample above uses model.name, model.role, model.note and model.agree.",
          ),
          label(
            "onInput のメッセージを update で受けて値を書き換え、次の描画で value として欄に戻します。",
            "Handle onInput in update to store the value; the next render passes it back as value.",
          ),
          label(
            '検証は view で値から計算し、error に some() か none() で渡します。上の見本では、25 文字以上で some("24 文字以内で入力してください") を渡しています。',
            "Validate in view and pass some() or none() as error; the sample passes a message once the name exceeds 24 characters.",
          ),
          label(
            "複数の欄は formClass の要素で囲むと、間隔が揃います。",
            "Wrap fields in an element with formClass to space them evenly.",
          ),
        ],
      }),
      h2(label("無効な入力欄", "Disabled field")),
      example(
        textInput<Msg>({
          name: "cat-locked",
          label: label(
            "変更できない欄",
            "Locked field",
          ),
          value: label("確定済み", "Finalized"),
          placeholder: none(),
          error: none(),
          disabled: true,
          onInput: msg.setName,
        }),
      ),
    ],
  };

  const properties: Page = {
    id: "properties",
    title: label("設定項目", "Property list"),
    group: label(
      "コンポーネント：入力",
      "Components · Input",
    ),
    wide: false,
    body: ({ model, link }) => [
      h1(label("設定項目", "Property list")),
      para(
        label(
          "設定パネルには、対象の設定項目を 1 行ずつ並べます。各行の左側に項目名、右側に値を変更するためのコントロールを配置します。",
          "A property list puts the setting name on the left and one control on the right. Try changing a value and watch the summary below.",
        ),
      ),
      example(
        propertyList<Msg>(
          label("図全体", "Diagram settings"),
          [
            propertyRow(
              "cat-layout",
              label("配置", "Layout"),
              choice<Msg>({
                name: "cat-layout",
                value: model.layout,
                options: [
                  {
                    value: "none",
                    label: label("なし", "None"),
                  },
                  {
                    value: "down",
                    label: label(
                      "階層（下へ）",
                      "Hierarchy (down)",
                    ),
                  },
                  {
                    value: "right",
                    label: label(
                      "階層（右へ）",
                      "Hierarchy (right)",
                    ),
                  },
                ],
                disabled: false,
                onChange: msg.setLayout,
              }),
            ),
            propertyRow(
              "cat-snap",
              label("吸着", "Snap"),
              choice<Msg>({
                name: "cat-snap",
                value: model.snap,
                options: [
                  {
                    value: "0",
                    label: label("なし", "None"),
                  },
                  { value: "8", label: "8" },
                  { value: "16", label: "16" },
                  { value: "32", label: "32" },
                ],
                disabled: false,
                onChange: msg.setSnap,
              }),
            ),
            propertyRow(
              "cat-acyclic",
              label(
                "循環を禁止",
                "Prevent cycles",
              ),
              toggle<Msg>({
                name: "cat-acyclic",
                on: model.acyclic,
                onLabel: label("オン", "On"),
                offLabel: label("オフ", "Off"),
                disabled: false,
                onToggle: msg.toggleAcyclic(),
              }),
            ),
            propertyRow(
              "cat-max",
              label(
                "出力数の上限",
                "Maximum outputs",
              ),
              entry<Msg>({
                name: "cat-max",
                value: model.maxOut,
                placeholder: some(
                  label("なし", "None"),
                ),
                numeric: true,
                disabled: false,
                onInput: msg.setMaxOut,
              }),
            ),
            propertyRow(
              "cat-fixed",
              label(
                "変更できない行",
                "Locked setting",
              ),
              toggle<Msg>({
                name: "cat-fixed",
                on: false,
                onLabel: label("オン", "On"),
                offLabel: label("オフ", "Off"),
                disabled: true,
                onToggle: msg.done(),
              }),
            ),
          ],
        ),
        para(
          label(
            `現在の設定：配置 ${model.layout}、吸着 ${model.snap}、循環を禁止 ${model.acyclic ? "オン" : "オフ"}、上限 ${model.maxOut === "" ? "なし" : model.maxOut}`,
            `Layout: ${model.layout}, snap: ${model.snap}, prevent cycles: ${model.acyclic ? "on" : "off"}, maximum: ${model.maxOut === "" ? "none" : model.maxOut}`,
          ),
        ),
      ),
      h2(
        label(
          "設定項目の動作",
          "How values change",
        ),
      ),
      list(
        [
          label(
            "各行にコントロールを 1 つ配置し、その値を設定値として使います。",
            "Each row has a single control bound to a setting.",
          ),
        ],
        [
          label(
            "値を変更するとすぐに設定に反映されるため、送信ボタンはありません。",
            "Changes apply immediately in this example.",
          ),
        ],
        [
          label(
            "オンとオフは、位置や色に加えて文字でも示します。",
            "The switch names both states so you can read its value without relying on color.",
          ),
        ],
      ),
      para(
        label(
          "複数の項目を上から順に入力するフォームには、",
          "For a form submitted as a whole, see ",
        ),
        link(
          "fields",
          label("入力欄", "Form fields"),
        ),
        label("を使います。", "."),
      ),
      source(
        [
          label(
            'propertyList("図全体", [',
            'propertyList("Diagram settings", [',
          ),
          label(
            '  propertyRow("snap", "吸着",',
            '  propertyRow("snap", "Snap",',
          ),
          '    choice({ name: "snap", value, options, … })),',
          label(
            '  propertyRow("acyclic", "循環を禁止",',
            '  propertyRow("acyclic", "Prevent cycles",',
          ),
          '    toggle({ name: "acyclic", on, onLabel, offLabel, … })),',
          label(
            '  propertyRow("max", "出力数の上限",',
            '  propertyRow("max", "Maximum outputs",',
          ),
          '    entry({ name: "max", value, numeric: true, … })),',
          "])",
        ].join("\n"),
      ),
    ],
  };

  const dialog: Page = {
    id: "dialog",
    title: label(
      "ダイアログ",
      "Confirmation dialog",
    ),
    group: label(
      "コンポーネント：通知",
      "Components · Feedback",
    ),
    wide: false,
    body: () => [
      h1(
        label(
          "ダイアログ",
          "Confirmation dialog",
        ),
      ),
      para(
        label(
          "取り消せない操作を実行する前に、ダイアログで確認します。ダイアログの外側の暗い部分を押すと閉じます。",
          "Ask for confirmation before an irreversible action. Select the backdrop to cancel.",
        ),
      ),
      example(
        plain(
          label("記録を削除…", "Delete record…"),
          `${btnClass} ${btnDangerClass}`,
          msg.openDialog(),
          false,
        ),
      ),
      source(
        [
          "confirmDialog({",
          label(
            '  title: "この記録を削除しますか？",',
            '  title: "Delete this record?",',
          ),
          label(
            '  body: "削除すると元に戻せません。",',
            '  body: "You cannot undo this action.",',
          ),
          label(
            '  confirmLabel: "削除",',
            '  confirmLabel: "Delete",',
          ),
          label(
            '  cancelLabel: "キャンセル",',
            '  cancelLabel: "Cancel",',
          ),
          "  destructive: true,",
          "  onConfirm, onCancel,",
          "})",
        ].join("\n"),
      ),
    ],
  };

  const toasts: Page = {
    id: "toasts",
    title: label("トースト", "Toasts"),
    group: label(
      "コンポーネント：通知",
      "Components · Feedback",
    ),
    wide: false,
    body: () => [
      h1(label("トースト", "Toasts")),
      para(
        label(
          "操作の結果を画面右下に表示します。4 種類のボタンを押して、通知を閉じてみてください。自動で消す場合は、アプリ側でタイマーを設定します。",
          "Try each tone and dismiss the notification in the corner. If a notification should disappear after a delay, set that timer in your application.",
        ),
      ),
      example(
        row(
          plain(
            label("成功", "Success"),
            btnClass,
            msg.toast("success"),
            false,
          ),
          plain(
            label("情報", "Information"),
            btnClass,
            msg.toast("info"),
            false,
          ),
          plain(
            label("注意", "Warning"),
            btnClass,
            msg.toast("warning"),
            false,
          ),
          plain(
            label("失敗", "Error"),
            btnClass,
            msg.toast("danger"),
            false,
          ),
        ),
      ),
      h2(
        label(
          "複数の通知の表示例",
          "Multiple notifications",
        ),
      ),
      example(
        toast<Msg>({
          id: "sample-success",
          tone: "success",
          message: label(
            "保存しました",
            "Saved.",
          ),
          onDismiss: msg.done(),
        }),
        toast<Msg>({
          id: "sample-danger",
          tone: "danger",
          message: label(
            "保存できませんでした",
            "Could not save.",
          ),
          onDismiss: msg.done(),
        }),
      ),
    ],
  };

  const links: Page = {
    id: "links",
    title: label(
      "リンクとパンくずリスト",
      "Links and breadcrumbs",
    ),
    group: label(
      "コンポーネント：操作",
      "Components · Actions",
    ),
    wide: false,
    body: ({ link, hrefTo }) => [
      h1(
        label(
          "リンクとパンくずリスト",
          "Links and breadcrumbs",
        ),
      ),
      para(
        label(
          "ページ内のリンクには下線が付き、ポインターを合わせると文字色と背景色が反転します。リンク先は右隣の列に開き、その列を開いている間はリンクの反転表示が続きます。表示例：",
          "Follow either link to read its destination beside this page. Try ",
        ),
        link("colors", label("色", "Colors")),
        label("、", " or "),
        link("type", label("文字", "Typography")),
        label("。", "."),
      ),
      h2(label("外部リンク", "External link")),
      example(
        textLink({
          label: label(
            "plgg のリポジトリ",
            "The plgg repository",
          ),
          to: "https://github.com/qmu/plgg",
          external: true,
        }),
      ),
      h2(label("パンくずリスト", "Breadcrumbs")),
      para(
        label(
          "パンくずリストは、階層の深い画面で現在の位置を示し、上位のページに戻るために使います。ドキュメントでは全幅ヘッダーに置き、ロゴから › でつなぎます。",
          "Breadcrumbs show the path to the current item. In documentation, place them in the full-width header after the logo and a › separator.",
        ),
      ),
      example(
        breadcrumb<Msg>([
          {
            label: label("ガイド", "Guide"),
            to: some(hrefTo("overview")),
          },
          {
            label: label(
              "部品一覧",
              "Component index",
            ),
            to: some(hrefTo("components")),
          },
          {
            label: label("リンク", "Links"),
            to: none(),
          },
        ]),
      ),
    ],
  };

  const theme: Page = {
    id: "theme",
    title: label(
      "テーマ切り替え",
      "Appearance toggle",
    ),
    group: label(
      "コンポーネント：操作",
      "Components · Actions",
    ),
    wide: false,
    body: ({ model, link }) => [
      h1(
        label(
          "テーマ切り替え",
          "Appearance toggle",
        ),
      ),
      para(
        label(
          "ライトテーマとダークテーマを切り替えるボタンです。既定のスキンでは丸い形で、標準レイアウトではサイドバーの下端に表示されます。",
          "Switch between light and dark colors. In the monochrome skin the control is round and fits in the sidebar footer.",
        ),
      ),
      example(
        themeToggle<Msg>({
          scheme: model.scheme,
          toggle: msg.toggleScheme(),
        }),
        para(
          label(
            `現在のテーマ：${model.scheme}`,
            `Current scheme: ${model.scheme}`,
          ),
        ),
      ),
      para(
        label(
          "切り替えると、",
          "The choice applies to the whole page, including the swatches under ",
        ),
        link("colors", label("色", "Colors")),
        label(
          "の見本を含め、画面全体に反映されます。選択したテーマはブラウザーに保存されます。",
          ", and is saved in browser storage.",
        ),
      ),
    ],
  };

  const language: Page = {
    id: "language",
    title: label(
      "言語の切り替え",
      "Language switch",
    ),
    group: label(
      "コンポーネント：操作",
      "Components · Actions",
    ),
    wide: false,
    body: () => [
      h1(
        label(
          "言語の切り替え",
          "Language switch",
        ),
      ),
      para(
        label(
          "同じページを別の言語で開くための地球アイコンのボタンです。押すと言語の一覧が開き、いま読んでいる言語は太字になります。テーマ切り替えの隣に置き、同じ形で表示されます。スクリプトを使わない details 要素なので、静的なサイトでも動作します。",
          "A globe that opens the same page in another language. Pressing it lists the languages, with the one being read in bold. It sits beside the appearance toggle and takes the same shape. It is a native details element, so it works on a static site with no script.",
        ),
      ),
      example(
        languageMenu({
          label: label(
            "表示言語を選ぶ",
            "Select language",
          ),
          opens: "down",
          options: [
            {
              label: "日本語",
              href: "#language",
              current: true,
            },
            {
              label: "English",
              href: "#language",
              current: false,
            },
          ],
        }),
        para(
          label(
            "opens に up を渡すと、一覧は上に開きます。サイドバーの下端に置くときに使います。",
            "Pass up as opens to open the list upward, as at the foot of a sidebar.",
          ),
        ),
      ),
      para(
        label(
          "plggpress では、サイト設定の languages に 2 つ以上の言語を指定すると、サイドバーの下端とスマートフォンの上部バーに表示されます。",
          "In plggpress, list two or more languages under languages in the site config and it appears at the foot of the sidebar and on the phone bar.",
        ),
      ),
      para(
        label(
          "言語ごとにページのパスが違うサイトでは、ビルドの後でこの部品を差し込みます。plggpress は配信する CSS をページで使われているクラスだけに絞るので、サイト設定の keepClasses に languageMenuClass・languageToggleClass・languageListClass・languageOptionClass を渡して、この部品の CSS を残します。",
          "A site whose pages differ in path between languages adds the switch after the build. plggpress trims its stylesheet to the classes the pages use, so pass languageMenuClass, languageToggleClass, languageListClass and languageOptionClass under keepClasses in the site config to keep the switch's rules.",
        ),
      ),
    ],
  };

  const connector: Page = {
    id: "connector",
    title: label(
      "MCP 接続の案内",
      "MCP connector",
    ),
    group: label(
      "コンポーネント：操作",
      "Components · Actions",
    ),
    wide: false,
    body: () => [
      h1(
        label("MCP 接続の案内", "MCP connector"),
      ),
      para(
        label(
          "サイトの MCP サーバーへの接続方法を示すプラグのアイコンです。クリックするとエンドポイントと登録コマンドが開きます。各値の横のクリップボードのボタンでコピーでき、コピーしたことは標準のトーストで知らせます。言語の切り替えと同じ details 要素なので、スクリプトなしで動作します。",
          "A plug that shows how to connect an agent to the site's MCP server. Pressing it opens the endpoint and the command that registers it; the clipboard beside each value copies it and says so in a toast. It is a native details element like the language switch, so it works with no script.",
        ),
      ),
      example(
        connectorMenu({
          label: label(
            "MCP サーバーに接続",
            "Connect to the MCP server",
          ),
          heading: label(
            "MCP サーバー",
            "MCP server",
          ),
          lead: label(
            "このサイトの記事を AI エージェントから検索・参照できます。",
            "Agents can search and read this site's pages.",
          ),
          opens: "down",
          copyLabel: label("コピー", "Copy"),
          copied: label(
            "クリップボードにコピーしました",
            "Copied to the clipboard",
          ),
          fields: [
            {
              label: label(
                "エンドポイント",
                "Endpoint",
              ),
              value:
                "https://mcp.example.com/mcp",
            },
            {
              label: "Claude Code",
              value:
                "claude mcp add --transport http example https://mcp.example.com/mcp",
            },
          ],
          links: [
            {
              label: label(
                "Claude のコネクタ設定を開く",
                "Open Claude connector settings",
              ),
              href: "https://claude.ai/settings/connectors?modal=add-custom-connector",
            },
          ],
        }),
      ),
      para(
        label(
          "plggpress では、サイト設定の mcp にエンドポイントを指定すると、言語の切り替えの隣に表示されます。",
          "In plggpress, give the endpoint under mcp in the site config and it appears beside the language switch.",
        ),
      ),
    ],
  };

  const anchorPage: Page = {
    id: "heading-anchor",
    title: label(
      "見出しへのリンク",
      "Heading anchor",
    ),
    group: label(
      "コンポーネント：操作",
      "Components · Actions",
    ),
    wide: false,
    body: () => [
      h1(
        label(
          "見出しへのリンク",
          "Heading anchor",
        ),
      ),
      para(
        label(
          "見出しの文字そのものが、その見出しへのリンクです。押すとアドレスに見出しの位置が付きます。h1 から h6 まですべてが対象です。",
          "The heading text itself links to the heading. Clicking it puts the heading in the address. Every level from h1 to h6 does this.",
        ),
      ),
      example(
        el(
          "h2",
          [attr("id", "sample-heading")],
          [
            headingAnchor("sample-heading", [
              text(
                label("使用例", "Sample heading"),
              ),
            ]),
          ],
        ),
      ),
    ],
  };

  const codeCopyPage: Page = {
    id: "code-copy",
    title: label("コードのコピー", "Copy code"),
    group: label(
      "コンポーネント：操作",
      "Components · Actions",
    ),
    wide: false,
    body: () => [
      h1(label("コードのコピー", "Copy code")),
      para(
        label(
          "文書の中のコードブロックの右上に出る、中身をクリップボードにコピーするボタンです。ポインターを合わせたときとキーボードでフォーカスしたときに表示され、押すと「コピーしました」としばらく表示します。タッチ操作の画面では常に表示されます。",
          "A button at a document code block's top right that copies its text to the clipboard. It shows on hover and on keyboard focus, and says it copied for a moment after a press. On touch screens it always shows.",
        ),
      ),
      example(
        el(
          "div",
          [attr("class", docClass)],
          [
            el(
              "pre",
              [],
              [
                code(
                  'import { ok } from "plgg";\n\nconst greet = (name: string) =>\n  ok(`hello, ${name}`);',
                ),
              ],
            ),
          ],
        ),
        para(
          label(
            "plggpress では、すべての文書ページのコードブロックにこのボタンが付きます。codeCopyInitScript を読み込むと、コードブロックを探して自動でボタンを付けます。",
            "plggpress puts this button on every code block of a document page. Loading codeCopyInitScript is all it takes; it finds the code blocks itself.",
          ),
        ),
      ),
    ],
  };

  const pagerPage: Page = {
    id: "doc-pager",
    title: label(
      "前後のページ",
      "Previous and next",
    ),
    group: label(
      "コンポーネント：操作",
      "Components · Actions",
    ),
    wide: false,
    body: () => [
      h1(
        label(
          "前後のページ",
          "Previous and next",
        ),
      ),
      para(
        label(
          "文書ページの末尾に置く、読む順で前と次のページへのリンクです。サイドバーに戻らずに読み進められます。最初と最後のページでは、該当しない側を表示しません。",
          "Links to the page before and after in reading order, at the foot of a document page, so a reader can go on without returning to the sidebar. The first and last pages leave out the missing side.",
        ),
      ),
      example(
        docPager({
          label: label(
            "前後のページ",
            "Previous and next",
          ),
          previousLabel: label(
            "前へ",
            "Previous",
          ),
          nextLabel: label("次へ", "Next"),
          previous: some({
            title: label(
              "言語の切り替え",
              "Language switch",
            ),
            href: "#language",
          }),
          next: some({
            title: label(
              "製品ページの冒頭",
              "Hero",
            ),
            href: "#hero",
          }),
        }),
        para(
          label(
            "plggpress では、サイドバーの並びから前後のページを決め、すべての文書ページの末尾に表示します。",
            "plggpress takes the neighbours from the sidebar's order and shows this at the foot of every document page.",
          ),
        ),
      ),
    ],
  };

  const heroPage: Page = {
    id: "hero",
    title: label("製品ページの冒頭", "Hero"),
    group: label(
      "コンポーネント：表示",
      "Components · Display",
    ),
    wide: false,
    body: () => [
      h1(label("製品ページの冒頭", "Hero")),
      para(
        label(
          "製品ページの最初に置く区画です。大きな製品名、何をするものかを示す 1 行、短い説明、行動を促すボタン、インストールコマンドを並べます。説明・ボタン・コマンドは省略できます。",
          "The opening of a product page: the name at display size, one line saying what it is, a short paragraph, calls to action and the install command. The paragraph, buttons and command may be left out.",
        ),
      ),
      example(
        hero({
          name: "plgg",
          tagline: label(
            "TypeScript で、失敗と値の欠けを型として扱う。",
            "Failure and absence, as part of the type.",
          ),
          text: [
            label(
              "外から来た値を検証して型を付けます。",
              "Validate values from outside and give them a type.",
            ),
          ],
          actions: [
            {
              label: label(
                "はじめる",
                "Get started",
              ),
              href: "#hero",
              primary: true,
            },
            {
              label: "GitHub",
              href: "#hero",
              primary: false,
            },
          ],
          install: ["npm install plgg"],
        }),
        para(
          label(
            "最初のボタンだけを primary にします。",
            "Make only the first action primary.",
          ),
        ),
      ),
      para(
        label(
          "plggpress では、原稿の冒頭に layout: home と hero・primary・secondary を書くと、そのページの最初に表示されます。",
          "In plggpress, write layout: home with hero, primary and secondary in a page's frontmatter and the page opens with it.",
        ),
      ),
    ],
  };

  const shellPage: Page = {
    id: "shell",
    title: label(
      "標準レイアウトの実装",
      "Using the shell",
    ),
    group: label("レイアウト", "Layout"),
    wide: false,
    body: ({ link }) => [
      h1(
        label(
          "標準レイアウト",
          "The standard shell",
        ),
      ),
      para(
        label(
          "shell は、サイドバーと横並びの列を描く plggstrap の枠です。どのページを開き、リンクの先をどこにするかはアプリが決め、shell はそれを受け取って列と操作部を描きます。",
          "shell is plggstrap's frame that draws the sidebar and the row of columns. Your application decides which pages are open and where links lead; shell receives that and draws the columns and their controls.",
        ),
      ),
      para(
        label(
          "使い方の最小の例は",
          "The smallest example is ",
        ),
        link(
          "first-screen",
          label(
            "最初の画面を作る",
            "Build your first screen",
          ),
        ),
        label(
          "にあります。列がどう開き、どう入れ替わるかの決まりは",
          ". The rules for how columns open and replace one another are in ",
        ),
        link(
          "open",
          label(
            "右に開く",
            "Opening the next column",
          ),
        ),
        label(
          "で定めています。shell を使うときは、その決まりどおりに pages を組むのがアプリの役目です。遷移と URL の扱いまで任せたいときは",
          "; with shell, building pages to follow those rules is the application's job. To hand navigation and the URL over as well, use ",
        ),
        link(
          "declarations",
          label(
            "宣言から一覧と詳細を作る",
            "building from a declaration",
          ),
        ),
        label("を使います。", " instead."),
      ),
      para(
        label(
          "pages の順番が左から右の表示順です。本文のリンクを開くときは、元のページまでを残し、右側を新しいページで置き換えます。close には右端を取り除いた状態のアドレスを渡します。最初の 1 枚には none() を渡します。",
          "The order of pages determines their positions from left to right. When a reader follows a link, keep the pages through its source and replace the rest with the destination. Give the last page a close address for the shorter strip. For a single page, pass none().",
        ),
      ),
      h2(
        label(
          "画面の構成",
          "Parts of the screen",
        ),
      ),
      list(
        [
          label(
            "左のサイドバーには製品名、グループごとに開閉できる目次、折りたたみボタンがあります。最下部にはテーマ切り替えボタンがあります。",
            "The sidebar holds the brand, navigation groups and fold control. Pass an appearance toggle in foot to put it below the navigation.",
          ),
        ],
        [
          label(
            "ページが 1 つのときは、サイドバーの右側全体に表示します。リンクを選ぶと右隣にページが開き、幅を等分します（",
            "A single page takes the space beside the sidebar. Open a second page to share that space (see ",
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
            "各列の上部にヘッダーがあり、その下の本文は列ごとにスクロールできます。",
            "Each page has a fixed header above its scrolling body.",
          ),
        ],
      ),
      h2(label("書き方", "Usage")),
      source(
        [
          "shell({",
          '  brand: "plggstrap",',
          '  home: "/",',
          "  atHome: false,",
          "  nav: {",
          label(
            "    groups,              // 目次（グループと項目）",
            "    groups, // Navigation groups and items",
          ),
          label(
            "    resolve: (id) => …,  // 項目に対応するアドレスを取得",
            "    resolve: (id) => …, // Address for an item",
          ),
          label(
            "    current: (id) => …,  // 現在のページに対応する項目かを判定",
            "    current: (id) => …, // Is this the current item?",
          ),
          label(
            "    toggle: true,        // グループを開閉する",
            "    toggle: true, // Collapsible groups",
          ),
          label(
            "    numbered: false,     // true で項目に 01、02、… と番号を付ける",
            "    numbered: false, // Show numbered rows when true",
          ),
          label(
            '    label: "目次",',
            '    label: "Contents",',
          ),
          "  },",
          "  drawer: none(),",
          "  folded: model.folded,",
          "  fold: [onClick(toggleFold)],",
          "  foot: [themeToggle({ … })],",
          "  pages: [",
          "    { route, title, close: none(), wide: false, body },",
          "    { route, title, close: some(href), wide: false, body },",
          "  ],",
          "})",
        ].join("\n"),
      ),
      para(
        label("スタイルは ", "Load "),
        code("kitCss(theme)"),
        label(
          " を一度読み込みます。配色は",
          " once. See ",
        ),
        link("colors", label("色", "Colors")),
        label("、その他の外観の設定は", " and "),
        link(
          "rules",
          label(
            "既定のスキン",
            "The monochrome skin",
          ),
        ),
        label("を参照してください。", "."),
      ),
    ],
  };

  const share: Page = {
    id: "share",
    title: label(
      "列幅と表示列数",
      "Sharing column width",
    ),
    group: label("レイアウト", "Layout"),
    wide: false,
    body: ({ link }) => [
      h1(
        label(
          "列幅と表示列数",
          "Sharing column width",
        ),
      ),
      para(
        label(
          "サイドバーの右側にある表示領域を、開いているページに配分します。同時に表示する列の数の上限は画面幅によって決まります。サイドバーが引き出すメニューに変わる境目（1024px）とは別です。",
          "Pages share the space beside the sidebar. The viewport width sets the strip’s maximum number of visible columns.",
        ),
      ),
      table(
        [
          label("画面の幅", "Viewport width"),
          label("表示列数", "Column capacity"),
        ],
        [
          [
            label("960px 未満", "Below 960px"),
            "1",
          ],
          [
            label("960〜1759px", "960–1759px"),
            label("最大 2", "Up to 2"),
          ],
          [
            label("1760px 以上", "1760px and up"),
            label("最大 3", "Up to 3"),
          ],
        ],
      ),
      h2(
        label(
          "ページ数に応じた表示",
          "As pages open",
        ),
      ),
      list(
        [
          label(
            "ページが 1 つの場合は、サイドバーの右側全体を使います。",
            "One page fills the space next to the sidebar.",
          ),
        ],
        [
          label(
            "2 つの場合は、両方が収まり、同じ幅指定なら等分します。",
            "Two pages share it equally when both fit and request the same width.",
          ),
        ],
        [
          label(
            "表示できる数を超えてページを開くと、表示領域が横にスクロールします。列を足しても、開いている列をさらに押し縮めないためです。",
            "Once the strip reaches capacity, another page extends it horizontally.",
          ),
        ],
        [
          label(
            "表示領域の左右にある送りボタンで、1 列ずつ移動できます。",
            "With the carousel installed, use its edge controls to move one column at a time.",
          ),
        ],
      ),
      para(
        label("このページから", "Open "),
        link("colors", label("色", "Colors")),
        label(
          "を開き、さらにページ内のリンクを選ぶと、列の動きを確認できます。",
          " and follow a link there to see how the strip grows.",
        ),
      ),
      h2(
        label(
          "2 列分の幅を使うページ",
          "Double-width pages",
        ),
      ),
      para(
        label(
          "画面全体を紹介するページには、2 列分の幅を使えます。",
          "A page showing an entire screen can request two columns of space. See ",
        ),
        link(
          "tpl-business",
          label(
            "業務アプリ",
            "Business application",
          ),
        ),
        label("がその例です。", "."),
      ),
      source(
        [
          "{ route, title, close, wide: true, body }",
          label(
            "// 2列分の幅を使用（表示領域の幅が上限）",
            "// Two columns, capped at the available width",
          ),
        ].join("\n"),
      ),
      h2(label("カード型の列", "Card columns")),
      para(
        label(
          `列の帯に shareCardsClass を足すと、地の色の上に、枠と角丸の付いた列が並びます。列の間と周りの間隔は、テーマの column-gap（${cssVar("column-gap")}）です。`,
          `Add shareCardsClass to the strip and the columns stand framed and rounded on the tinted ground. The space between and around them is the theme's column-gap (${cssVar("column-gap")}).`,
        ),
      ),
      source(
        [
          'el("div", [class_(`${shareClass} ${shareCardsClass}`)], columns)',
          label(
            "// 間隔はテーマの column-gap で決める",
            "// The theme's column-gap sets the space",
          ),
        ].join("\n"),
      ),
    ],
  };

  const sidebar: Page = {
    id: "sidebar",
    title: label("サイドバー", "Sidebar"),
    group: label("レイアウト", "Layout"),
    wide: false,
    body: ({ link }) => [
      h1(label("サイドバー", "Sidebar")),
      para(
        label(
          "目次の項目をグループに分け、各行を罫線で区切ります。現在のページに対応する項目が強調されます。",
          "Group navigation rows under headings. Use current to mark the active page.",
        ),
      ),
      list(
        [
          label(
            "目次はグループごとに開閉できます。初期状態では、現在のページを含むグループだけが開いています。",
            "With toggle enabled, the group containing the current page starts open.",
          ),
        ],
        [
          label(
            "numbered を有効にすると、開閉できるグループ内の項目に 01 から順に番号が付きます。",
            "Enable numbered to count rows from 01 within each collapsible group.",
          ),
        ],
        [
          label(
            "開閉アイコンは全幅ヘッダーのロゴ左に置きます。サイドバーの目次は「はじめに」から並べ、細い罫線の下に言語とライト / ダークの切り替えを置きます。言語メニューは上に開きます。",
            "Place the sidebar toggle to the left of the logo in the full-width header. Begin the sidebar navigation with Getting started. Below a thin rule at the bottom, place the language and light/dark controls. The language menu opens upward.",
          ),
        ],
        [
          label(
            "最小化すると、グループごとの正方形ボタンが残ります。ホバー、クリック、キーボードでグループ内の項目を開けます。",
            "When minimized, the sidebar keeps one square button per group. Open its links by hovering, clicking, or using the keyboard.",
          ),
        ],
      ),
      para(
        label(
          "サイドバーだけを使えます（",
          "To render just the navigation, use ",
        ),
        code("sidebarNav"),
        label(
          "）。画面全体の構成は、",
          ". For the complete frame, see ",
        ),
        link(
          "shell",
          label(
            "標準レイアウト",
            "The standard shell",
          ),
        ),
        label("を参照してください。", "."),
      ),
    ],
  };

  const tplBusiness: Page = {
    id: "tpl-business",
    title: label(
      "業務アプリ",
      "Business application",
    ),
    group: label("レイアウト", "Layout"),
    wide: true,
    body: ({ link, assetBase }) => [
      h1(
        label(
          "業務アプリ",
          "Business application",
        ),
      ),
      para(
        label(
          "受託開発の管理を題材にした画面例です。メニュー、一覧、詳細、関連情報の順に、右隣の列にページが開きます。",
          "Explore a project management screen. Pick a menu item, open a record and follow a related item into the next column.",
        ),
      ),
      para(
        label(
          "列の開き方は",
          "Columns open as defined in ",
        ),
        link(
          "open",
          label(
            "右に開く",
            "Opening the next column",
          ),
        ),
        label(
          "の決まりどおりです。一覧から 1 件を開き、同じ一覧で別の 1 件を選ぶと、詳細の列が入れ替わります。この画面は",
          ": open one record from a list, choose another in the same list, and the detail column is replaced. The screen uses ",
        ),
        link(
          "declarations",
          label(
            "宣言から一覧と詳細を作る",
            "building from a declaration",
          ),
        ),
        label(
          "と同じ declare と schedule で、メニューと検索、選択と URL の対応を定めています。検索結果、詳細、関連情報の列はアプリ側で組み立て、multiColumnWith で並べています。宣言は ",
          ", which define the menu and search, and how selection maps to the URL. The application builds the result, record and related columns itself and lays them out with multiColumnWith. The declaration is in ",
        ),
        textLink({
          label: "sections.ts",
          to: "https://github.com/qmu/plgg/blob/main/packages/plggstrap-example/src/demo1/sections.ts",
          external: true,
        }),
        label(
          "、列の描画は ",
          ", the column rendering in ",
        ),
        textLink({
          label: "bizMenuDemo.ts",
          to: "https://github.com/qmu/plgg/blob/main/packages/plggstrap-example/src/demo1/bizMenuDemo.ts",
          external: true,
        }),
        label(
          "、道筋の扱いは ",
          ", and the trail in ",
        ),
        textLink({
          label: "trail.ts",
          to: "https://github.com/qmu/plgg/blob/main/packages/plggstrap-example/src/demo1/trail.ts",
          external: true,
        }),
        label(" にあります。", "."),
      ),
      screen(
        assetBase + "demo1.html",
        label(
          "DevDesk — 業務メニュー",
          "DevDesk — project menu",
        ),
        label(
          "新しいタブで開く",
          "Open in a new tab",
        ),
      ),
      para(
        label(
          "たどったページの順序は「道筋」として URL に記録されます。途中の列でリンクを選ぶと、その右側の列が新しいリンク先に置き換わります。固定パネルを使う例は、",
          "The address records your trail through the data. Selecting a different item in an earlier column replaces the steps to its right. For an example with a pinned panel, see ",
        ),
        link(
          "tpl-workspace",
          label("ワークスペース", "Workspace"),
        ),
        label("を参照してください。", "."),
      ),
    ],
  };

  const tplWorkspace: Page = {
    id: "tpl-workspace",
    title: label("ワークスペース", "Workspace"),
    group: label("レイアウト", "Layout"),
    wide: true,
    body: ({ link, assetBase }) => [
      h1(label("ワークスペース", "Workspace")),
      para(
        label(
          "左側に会話などの固定パネルを配置し、その右側でメニューと列をスクロールできる画面です。列が増えると、固定パネルは最小幅に達するまで狭くなります。",
          "The left panel stays in place while the menu and records scroll beside it. Opening more columns narrows the panel down to its minimum width.",
        ),
      ),
      screen(
        assetBase +
          "demo4.html?x=Lprojects.Sstorefront",
        label("ワークスペース", "Workspace"),
        label(
          "新しいタブで開く",
          "Open in a new tab",
        ),
      ),
      para(
        label(
          "workspaceWith で固定パネルと列を組み、resolveTrail に各列から進める項目を渡します。URL の道筋に無効な項目があれば、たどれる最後の列までを復元します。既存の画面に道筋や列幅の計算だけを加える場合は plggstrap/columns から読み込めます。",
          "Use workspaceWith for the frame and give resolveTrail a resolver for the steps each column offers. If a saved trail contains a stale step, the workspace restores the valid prefix. Import the trail and geometry helpers from plggstrap/columns to use them in an existing screen.",
        ),
      ),
      para(
        label(
          "メニューは細く折りたためます。一覧から詳細を開く操作は、",
          "Fold the menu into a rail and open a record. Compare the same navigation in the ",
        ),
        link(
          "tpl-business",
          label(
            "業務アプリ",
            "Business application",
          ),
        ),
        label("と同じです。", "."),
      ),
    ],
  };

  const tplForms: Page = {
    id: "tpl-forms",
    title: label("フォーム", "Forms"),
    group: label("レイアウト", "Layout"),
    wide: true,
    body: ({ link, assetBase }) => [
      h1(label("フォーム", "Forms")),
      para(
        label(
          "FormField の配列を declaredForm に渡すと入力欄が並びます。送信時には同じ配列と入力値を parseForm に渡し、検証結果を各欄に戻します。",
          "Pass an array of FormField declarations to declaredForm to draw the fields. On submit, pass those same declarations and the draft values to parseForm, then show validation errors beside the affected fields.",
        ),
      ),
      para(
        label(
          "入力項目を宣言して組み立てたフォームです。入力内容の検証、ダイアログでの確認、トーストでの結果通知までを試せます。",
          "Try a form built from field declarations. Enter a value, check the validation message and confirm the action to see its result.",
        ),
      ),
      screen(
        assetBase + "forms.html",
        label("フォーム", "Forms"),
        label(
          "新しいタブで開く",
          "Open in a new tab",
        ),
      ),
      para(
        label(
          "この例では、",
          "This example combines ",
        ),
        link(
          "fields",
          label("入力欄", "Form fields"),
        ),
        label("、", ", "),
        link(
          "dialog",
          label(
            "ダイアログ",
            "Confirmation dialog",
          ),
        ),
        label("、", " and "),
        link(
          "toasts",
          label("トースト", "Toasts"),
        ),
        label("を使っています。", "."),
      ),
    ],
  };

  /** The component sheets, family by family. */
  const sheets = componentPages(label);
  const byFamily: ReadonlyArray<Page> = [
    label(
      "コンポーネント：操作",
      "Components · Actions",
    ),
    label(
      "コンポーネント：入力",
      "Components · Input",
    ),
    label(
      "コンポーネント：表示",
      "Components · Display",
    ),
    label(
      "コンポーネント：通知",
      "Components · Feedback",
    ),
  ].flatMap((family: SoftStr) =>
    [
      buttons,
      links,
      theme,
      language,
      connector,
      anchorPage,
      pagerPage,
      codeCopyPage,
      heroPage,
      fields,
      contactFormPage(label),
      properties,
      dialog,
      toasts,
      ...sheets,
    ].filter(
      (page: Page) => page.group === family,
    ),
  );

  const aims: Page = {
    id: "aims",
    title: label("ねらい", "Aims"),
    group: label("はじめに", "Getting started"),
    wide: false,
    body: ({ link }) => [
      h1(label("ねらい", "Aims")),
      para(
        label(
          "ページを横に並べ、横方向にスクロールさせる理由を説明します。",
          "Why pages are laid side by side and scrolled horizontally.",
        ),
      ),
      h2(
        label(
          "ワイドなモニターを使い切る",
          "Use the width of today's monitors",
        ),
      ),
      para(
        label(
          "安価な PC モニターでも、横長のワイド画面が一般的になりました。縦に 1 列だけ並べるレイアウトでは、画面の左右が余ります。ページを横に並べれば、画面の幅をそのまま使えます。",
          "Even inexpensive PC monitors are now wide. A single vertical column leaves both sides of the screen empty; laying pages side by side puts the whole width to work.",
        ),
      ),
      h2(
        label(
          "アイウェアで見やすい",
          "Comfortable on eyewear",
        ),
      ),
      para(
        label(
          "人間の視野は縦より横に広く、横に目を動かす方が自然です。近い将来、アイウェアでブラウザーを見るようになれば、横長に広がるレイアウトの方が見やすくなります。",
          "Human vision spans wider than it does tall, and moving the eyes sideways comes naturally. When browsers are viewed through eyewear, a layout that spreads horizontally will be the easier one to read.",
        ),
      ),
      h2(
        label(
          "ブラウザー AI がたどりやすい",
          "Easy for browser AI to traverse",
        ),
      ),
      para(
        label(
          "リンクを選ぶたびに、元のページを残したまま右隣に列が増えます。たどった経路が画面にそのまま残るので、ブラウザーを操作する AI も、いまどこにいて、どこから来たかを読み取れます。このガイドのように開いているページの並びを URL に保存すれば、その経路を共有できます。",
          "Each link followed adds a column to the right while the earlier pages stay open. The path taken remains on screen, so an AI driving the browser can read where it is and how it got there. Save the row of open pages in the URL, as this guide does, and the path can be shared too.",
        ),
      ),
      h2(
        label(
          "ステートレスなレイアウト",
          "A stateless layout",
        ),
      ),
      para(
        label(
          "画面は、開いたページの列の並びだけで決まります。どのページをどの順に並べることもでき、このガイドでは並びを URL に保存しています。",
          "The screen is nothing more than the row of open pages. Any pages can stand in any order; this guide saves the row in the URL.",
        ),
      ),
      h2(
        label(
          "アクセシビリティへの配慮",
          "Accessibility",
        ),
      ),
      para(
        label(
          "横方向のスクロールに頼らなくても使えるようにしています。",
          "Every page stays usable without horizontal scrolling gestures:",
        ),
      ),
      list(
        [
          label(
            "スマートフォンでは、列の順序を保ったまま 1 列ずつ表示します。",
            "On a phone, columns are shown one at a time, in the same order.",
          ),
        ],
        [
          label(
            "縦方向のホイールしかないマウスでも、列の端に出るボタンで 1 列ずつ送れます。",
            "With a mouse that has only a vertical wheel, buttons at the strip's edges step through the columns one at a time.",
          ),
        ],
      ),
      h2(
        label(
          "plgg の上に積み重なる",
          "Built on plgg",
        ),
      ),
      para(
        label(
          "plggstrap は単独のライブラリではなく、plgg ファミリの一番上の層です。plggstrap で書く画面は、plgg-view の画面そのものです。",
          "plggstrap is not a library on its own but the top layer of the plgg family. A screen written with plggstrap is a plgg-view screen.",
        ),
      ),
      list(
        [
          label(
            "plgg：値と型を扱う土台です。値があるかないかを表す Option（some と none）、成功または失敗を表す Result、処理をつなぐ pipe などを提供します。",
            "plgg is the foundation for values and types: Option (some and none) for a value that may be absent, Result for success or failure, pipe for chaining, and so on.",
          ),
        ],
        [
          label(
            "plgg-view：画面を描き、操作に応えます。画面は、状態（Model）、操作で届くメッセージ（Msg）、状態を更新する関数（update）、状態から画面を描く関数（view）の 4 つで組み立てます。",
            "plgg-view renders the UI and handles events. A screen is built from four parts: the state (Model), the messages events send (Msg), a function that updates the state (update), and a function that renders the state (view).",
          ),
        ],
        [
          label(
            "plggstrap：plgg-view の上で、ページを列に並べるレイアウト、差し替えられるスキン、ボタンや一覧などの部品を提供します。",
            "plggstrap, on top of plgg-view, provides the layout that lines pages up as columns, swappable skins, and parts such as buttons and lists.",
          ),
        ],
      ),
      para(
        label(
          "plgg と plgg-view をすべて覚えてから始める必要はありません。必要な分はガイドの中で、使う箇所ごとに説明します。詳しくは ",
          "You need not learn all of plgg and plgg-view first; the guide explains each piece where it is used. For the full story, see ",
        ),
        textLink({
          label: "plgg",
          to: "https://plgg.qmu.co.jp/",
          external: false,
        }),
        label(" を参照してください。", "."),
      ),
      para(
        label(
          "手を動かして確かめるなら、",
          "To try it hands-on, start with ",
        ),
        link(
          "start",
          label("インストール", "Installation"),
        ),
        label(
          "から始めてください。店舗一覧から詳細を右に開く画面を作ります。",
          ". It leads into a screen that opens a store's details to the right of the list.",
        ),
      ),
    ],
  };

  const skins: Page = {
    id: "skins",
    title: label("スキン", "Skins"),
    group: label("スキン", "Skins"),
    wide: false,
    body: ({ link }) => [
      h1(label("スキン", "Skins")),
      para(
        label(
          "スキンは、デザインのうち変数として差し替えられる観点の集まりです。レイアウトと部品の振る舞いはそのままに、外観だけを変えます。",
          "A skin is the set of design aspects that can be swapped as variables. The layout and the parts' behavior stay; only the look changes.",
        ),
      ),
      para(
        label(
          "スキンを指定しないときの外観は、",
          "With no skin chosen, the look is ",
        ),
        link(
          "rules",
          label(
            "既定のスキン：モノトーン",
            "the monochrome skin",
          ),
        ),
        label(
          "で説明しています。別のスキンに切り替える方法と、実際に切り替えた様子は",
          ". How to switch to another skin, with a live switcher, is in ",
        ),
        link(
          "looks",
          label(
            "スキンを差し替える",
            "Switching skins",
          ),
        ),
        label("にあります。", "."),
      ),
      para(
        label(
          "差し替えられる観点のうち、",
          "Of the aspects a skin sets, ",
        ),
        link("colors", label("色", "Colors")),
        label(
          "では用途ごとに名前の付いた色を、",
          " covers the colors named by role, and ",
        ),
        link("type", label("文字", "Typography")),
        label(
          "ではフォントと文字の大きさを一覧します。",
          " covers fonts and sizes.",
        ),
      ),
      h2(
        label(
          "差し替えられる観点",
          "What a skin sets",
        ),
      ),
      para(
        label(
          "スキンは Appearance という型の値です。次の観点ごとにフィールドがあり、どれも省略できません。新しいスキンを作るときに、決め忘れた観点があれば型チェックで分かります。",
          "A skin is a value of type Appearance. It has a field for each aspect below, and none can be omitted, so the compiler catches an aspect a new skin forgets.",
        ),
      ),
      table(
        [
          label("観点", "Aspect"),
          label("フィールド", "Fields"),
          label("変わるもの", "What changes"),
        ],
        [
          [
            label("文字", "Type"),
            code("font, mono, size, leading"),
            label(
              "本文と等幅のフォント、文字の大きさ、行の高さ",
              "Body and monospace fonts, size, line height",
            ),
          ],
          [
            label("線", "Lines"),
            code("rule, hairline, ruleWidth"),
            label(
              "列や帯の枠線、内側の区切り線、線の太さ",
              "Frames of columns and bars, quieter separators, line width",
            ),
          ],
          [
            label("形", "Shape"),
            code("radius"),
            label(
              "ボタン・入力欄・箱の角の丸み",
              "Corner radius of controls and boxes",
            ),
          ],
          [
            label("強調", "Emphasis"),
            code("current, hover, press"),
            label(
              "現在地と右の列を開いたリンク、ポインターを合わせた行、押している間の表示",
              "Where the reader is and the link that opened the next column; a hovered row; a control being pressed",
            ),
          ],
          [
            label("密度", "Density"),
            code("head, gutter, page"),
            label(
              "ヘッダーの高さ、行と帯の左右の余白、ページの内側の余白",
              "Header height, side gutters, page padding",
            ),
          ],
          [
            label("奥行き", "Depth"),
            code("elevation"),
            label(
              "ダイアログやトーストの影",
              "Shadow of dialogs and toasts",
            ),
          ],
          [
            label("動き", "Motion"),
            code(
              "quick, arrive, leave, swap, ease",
            ),
            label(
              "状態の変化と、列が開く・閉じる・入れ替わる時間、加減速",
              "Timing of state changes and of columns opening, closing and swapping; easing",
            ),
          ],
        ],
      ),
      h2(
        label(
          "スキンが変えないもの",
          "What a skin leaves alone",
        ),
      ),
      list(
        [
          label(
            "列の構成と開閉の決まり、列幅の配分と表示列数の境目。これらはレイアウトの仕様です。",
            "The column structure and opening rules, width sharing and column-count breakpoints \u2014 these are the layout's rules.",
          ),
        ],
        [
          label(
            "部品の振る舞いと、読み上げのための属性。",
            "How parts behave, and their accessibility attributes.",
          ),
        ],
        [
          label(
            "色の値そのもの。色の値はテーマのパレットが決め、スキンはどの役割の色を線や強調に使うかを選びます。",
            "The color values themselves: the theme's palette sets them, and a skin chooses which role colors its lines and emphasis use.",
          ),
        ],
      ),
    ],
  };

  // the layout chapter's pages, picked by id so the
  // sidebar can interleave them with the pages above
  const chapter = layoutChapter(label);
  const layoutPages = (
    ids: ReadonlyArray<SoftStr>,
  ): ReadonlyArray<Page> =>
    ids.flatMap((id: SoftStr) =>
      chapter.filter(
        (page: Page) => page.id === id,
      ),
    );

  const partnerPane: Page = {
    id: "partner-pane",
    title: label(
      "パートナーのカラム",
      "Partner columns",
    ),
    group: shellPage.group,
    wide: false,
    body: () => [
      h1(
        label(
          "パートナーのカラム",
          "Partner columns",
        ),
      ),
      para(
        label(
          "パートナーのサイトは、サイト名、実際のホスト名、独立した目次と本文を持つシェルとして並びます。",
          "A partner shell shows its title and hostname, with its own sidebar and page columns.",
        ),
      ),
      h2(label("元のページ", "Original page")),
      para(
        label(
          "対話型の図や画像は、本文の中に説明とリンクを表示します。ページを取得できないときも、元のページを開けます。",
          "Diagrams and illustrations have descriptions and links. If a page cannot load in a column, the fallback links to the original page.",
        ),
      ),
    ],
  };

  /** Every page, in the order the sidebar lists them. */
  return [
    overview,
    aims,
    ...gettingStarted(label),
    ...layoutPages([
      "layout",
      "column",
      "open",
      "narrow",
    ]),
    share,
    sidebar,
    metrics,
    ...layoutPages(["header-actions", "motion"]),
    shellPage,
    partnerPane,
    scheduledExample(label),
    tplBusiness,
    tplWorkspace,
    tplForms,
    skins,
    looks,
    rules,
    colors,
    type,
    componentIndex(label, (id: SoftStr) => {
      const hit = byFamily.find(
        (page: Page) => page.id === id,
      );
      return hit === undefined
        ? none()
        : some(hit);
    }),
    extending(label),
    ...componentCategoryPages(
      label,
      label("コンポーネント", "Components"),
      byFamily,
    ),
    // each component keeps its own address, unlisted: the
    // category pages above are what the sidebar shows
    ...byFamily.map((page) => ({
      ...page,
      group: "",
    })),
  ];
};
export const pages = makePages("ja");
const englishPages = makePages("en");
export const pagesFor = (locale: Locale) =>
  locale === "en" ? englishPages : pages;
