import type { Page } from "./page.ts";
import type { Label } from "./locale.ts";
import {
  h1,
  h2,
  h3,
  para,
  source,
  plainSource,
  screen,
} from "./parts.ts";

export const gettingStarted = (
  label: Label,
): ReadonlyArray<Page> => {
  const group = label(
    "はじめに",
    "Getting started",
  );
  const startTitle = label(
    "インストール",
    "Installation",
  );
  const firstTitle = label(
    "最初の画面を作る",
    "Build your first screen",
  );
  return [
    {
      id: "start",
      title: startTitle,
      group,
      wide: false,
      body: ({ link }) => [
        h1(startTitle),
        para(
          label(
            "Node.js 20 以上と npm を使います。作った画面をブラウザーで開くためのローカルサーバーには Python 3 を使います。",
            "You need Node.js 20 or later with npm. Python 3 serves the finished screen locally so a browser can open it.",
          ),
        ),
        para(
          label(
            "空のディレクトリを作り、3つのパッケージと、型チェック・バンドル用の道具を入れます。バージョンは、このガイドの手順を確かめたものです。",
            "Make an empty directory and install the three packages, plus the tools for type checking and bundling. The versions are the ones this guide was checked against.",
          ),
        ),
        plainSource(
          "mkdir stores && cd stores\nnpm init -y\nnpm install plgg@0.0.27 plgg-view@0.1.1 plggmatic@0.5.17\nnpm install --save-dev typescript esbuild",
        ),
        para(
          label(
            "3つのパッケージの関係は",
            "How the three packages relate is described in ",
          ),
          link("aims", label("ねらい", "Aims")),
          label(
            "で説明しています。続けて",
            ". Next, ",
          ),
          link("first-screen", firstTitle),
          label(
            "で、この stores ディレクトリに画面を作ります。",
            " builds a screen in this stores directory.",
          ),
        ),
        h2(
          label(
            "このガイドを手元で動かす",
            "Running this guide locally",
          ),
        ),
        para(
          label(
            "plggmatic 自体に手を加える場合は、リポジトリを取得してビルドします。カタログは http://localhost:8000/ で開きます。",
            "To work on plggmatic itself, clone the repository and build it. The catalog opens at http://localhost:8000/.",
          ),
        ),
        plainSource(
          "git clone https://github.com/qmu/plgg.git\ncd plgg\nsh scripts/build.sh\ncd packages/plggmatic-example\nnpm run build\nnpm run preview",
        ),
      ],
    },
    {
      id: "first-screen",
      title: firstTitle,
      group,
      wide: false,
      body: ({ link }) => [
        h1(firstTitle),
        para(
          label(
            "店舗の一覧から、選んだ店舗の詳細を右の列に開く画面を作ります。一覧は残ったままで、別の店舗を選ぶと右の列が入れ替わります。plggmatic の基本の形です。",
            "This page builds a screen that opens a chosen store's details in a column to the right of the store list. The list stays in place, and choosing another store replaces the right column. This is plggmatic's basic shape.",
          ),
        ),
        para(
          label(
            "作業は",
            "Work in the stores directory made in ",
          ),
          link(
            "start",
            label("インストール", "Installation"),
          ),
          label(
            "で作った stores ディレクトリで行います。まず一覧だけを表示して動かし、次に詳細の列を足します。",
            ". First get the list alone running, then add the detail column.",
          ),
        ),
        h2(
          label(
            "1. 一覧を表示する",
            "1. Show the list",
          ),
        ),
        para(
          label(
            "stores.ts というファイルを作り、次の5つを順に書き足します。",
            "Create a file named stores.ts and add the following five parts in order.",
          ),
        ),
        h3(label("データ", "The data")),
        para(
          label(
            "使う関数を読み込み、店舗のデータを用意します。Readonly を付けると、作った後でプロパティに再代入するコードを TypeScript が型チェックで止めます。",
            "Import what the screen uses and prepare the store data. With Readonly, TypeScript's type check rejects code that reassigns a property after the value is made.",
          ),
        ),
        source(
          [
            "import {",
            "  type Option,",
            "  none,",
            "  some,",
            "  pipe,",
            "  matchOption,",
            '} from "plgg";',
            'import { type Html, text, onClick } from "plgg-view";',
            'import { sandbox, cmdNone } from "plgg-view/client";',
            'import { shell, kitCss, itemList, button } from "plggmatic";',
            'import { defaultTheme } from "plggmatic/style";',
            "",
            "type Store = Readonly<{",
            "  id: string;",
            "  name: string;",
            "  address: string;",
            "}>;",
            "",
            "const stores: ReadonlyArray<Store> = [",
            '  { id: "shibuya", name: "Shibuya", address: "1-2-3 Dogenzaka" },',
            '  { id: "ueno", name: "Ueno", address: "4-5-6 Ueno" },',
            '  { id: "kichijoji", name: "Kichijoji", address: "7-8-9 Honcho" },',
            "];",
          ].join("\n"),
        ),
        h3(
          label(
            "状態とメッセージ",
            "State and messages",
          ),
        ),
        para(
          label(
            "Model は画面の状態です。selected は「選ばれた店舗」で、まだ何も選ばれていないこともあるので Option<Store> にします。選ばれていないときは none()、選ばれたら some(店舗) です。null を使わずに「ないこと」を型で表すのが plgg のやり方です。",
            "Model is the screen's state. selected is the chosen store; since nothing may be chosen yet, it is an Option<Store>: none() before a choice, some(store) after. plgg expresses absence in the type instead of with null.",
          ),
        ),
        para(
          label(
            "Msg は操作で届くメッセージです。update は、メッセージと今の状態から次の状態を返します。状態を直接書き換えず、新しい状態を返すだけです。",
            "Msg is a message that interaction sends. update takes a message and the current state and returns the next state. It never changes the state in place; it only returns a new one.",
          ),
        ),
        source(
          [
            "type Model = Readonly<{",
            "  folded: boolean;",
            "  selected: Option<Store>;",
            "}>;",
            "",
            "type Msg =",
            '  | Readonly<{ kind: "fold" }>',
            '  | Readonly<{ kind: "select"; store: Store }>;',
            "",
            "const init: Model = { folded: false, selected: none() };",
            "",
            "const update = (msg: Msg, model: Model): Model =>",
            '  msg.kind === "fold"',
            "    ? { ...model, folded: !model.folded }",
            "    : { ...model, selected: some(msg.store) };",
          ].join("\n"),
        ),
        h3(
          label("一覧のページ", "The list page"),
        ),
        para(
          label(
            "plggmatic では、列の1枚1枚をページと呼びます。route は列を見分けるための名前で、ページごとに異なる値にします。title は列の見出し、body は本文です。一覧は左端の1枚目で閉じる先がないので、close は none() です。",
            "In plggmatic each column is a page. route is the name that tells columns apart, so give each page its own. title is the column's heading and body its content. The list is the first page at the left with nowhere to close to, so close is none().",
          ),
        ),
        para(
          label(
            "本文には itemList で店舗を並べ、各行に button を置きます。ボタンを押すと onPress に渡したメッセージが update に届きます。",
            "The body lists the stores with itemList and puts a button on each row. Pressing a button sends its onPress message to update.",
          ),
        ),
        source(
          [
            'const home = "./stores.html";',
            "",
            "const listPage = {",
            "  route: home,",
            '  title: "Stores",',
            "  close: none(),",
            "  wide: false,",
            "  body: [",
            "    itemList<Msg>(",
            "      stores.map((store) => ({",
            "        title: store.name,",
            "        note: some(store.address),",
            "        trailing: [",
            "          button<Msg>({",
            '            label: "Open",',
            '            onPress: { kind: "select", store },',
            "            disabled: false,",
            "          }),",
            "        ],",
            "      })),",
            "    ),",
            "  ],",
            "};",
          ].join("\n"),
        ),
        h3(label("画面全体", "The whole screen")),
        para(
          label(
            "view は状態から画面を描く関数です。戻り値の Html<Msg> は「Msg を送れる画面の記述」を表します。shell はサイドバーと列を並べる plggmatic の枠で、pages に渡した順に左から列が並びます。今は一覧の1枚だけです。",
            "view is the function that draws the screen from the state. Its result, Html<Msg>, is a description of a screen that can send Msg. shell is plggmatic's frame of sidebar and columns; pages are laid out from left to right in the order given. For now there is only the list.",
          ),
        ),
        source(
          [
            "const view = (model: Model): Html<Msg> =>",
            "  shell<Msg>({",
            '    brand: "Stores",',
            "    home,",
            "    atHome: true,",
            "    nav: {",
            "      groups: [",
            "        {",
            '          label: "Stores",',
            '          items: [{ label: "All stores", href: some(home), children: [] }],',
            "        },",
            "      ],",
            "      resolve: (path) => path,",
            "      current: (path) => path === home,",
            "      toggle: false,",
            "      numbered: false,",
            '      label: "Contents",',
            "    },",
            "    folded: model.folded,",
            '    fold: [onClick<Msg>({ kind: "fold" })],',
            "    foot: [],",
            "    drawer: none(),",
            "    pages: [listPage],",
            "  });",
          ].join("\n"),
        ),
        h3(label("起動", "Starting it")),
        para(
          label(
            "kitCss で plggmatic のスタイルを読み込み、sandbox で画面を動かします。sandbox は init の状態を描き、メッセージが届くたびに update と view を呼びます。cmdNone() は「通信などの副作用はない」という印です。",
            "kitCss loads plggmatic's styles, and sandbox runs the screen: it draws the init state, then calls update and view for every message. cmdNone() marks that there is no side effect such as a request.",
          ),
        ),
        source(
          [
            'const style = document.createElement("style");',
            "style.textContent = kitCss(defaultTheme);",
            "document.head.appendChild(style);",
            "",
            "sandbox<Model, Msg>({",
            "  init: [init, cmdNone()],",
            "  update: (msg, model) => [update(msg, model), cmdNone()],",
            "  view,",
            "})(document.body);",
          ].join("\n"),
        ),
        h3(
          label(
            "ブラウザーで確かめる",
            "Try it in the browser",
          ),
        ),
        para(
          label(
            "同じディレクトリに stores.html を保存します。",
            "Save stores.html in the same directory.",
          ),
        ),
        plainSource(
          '<!doctype html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Stores</title>\n<body><script type="module" src="./stores.js"></script></body>',
        ),
        para(
          label(
            "型を確かめてから1つの JavaScript にまとめ、ローカルサーバーを起動します。",
            "Check the types, bundle into one JavaScript file, and start a local server.",
          ),
        ),
        plainSource(
          "npx tsc --noEmit --strict --target es2022 --module esnext --moduleResolution bundler --lib es2022,dom --skipLibCheck stores.ts\nnpx esbuild stores.ts --bundle --format=esm --outfile=stores.js\npython3 -m http.server 8000",
        ),
        para(
          label(
            "http://localhost:8000/stores.html を開くと、3つの店舗の一覧が1列で表示されます。Open を押すと selected は更新されますが、view がまだ selected を使っていないので画面は変わりません。サーバーは動かしたままにしておきます。",
            "Open http://localhost:8000/stores.html and the three stores appear as one column. Pressing Open updates selected, but view does not use selected yet, so nothing changes on screen. Leave the server running.",
          ),
        ),
        h2(
          label(
            "2. 右に詳細を開く",
            "2. Open the details to the right",
          ),
        ),
        h3(
          label(
            "詳細のページ",
            "The detail page",
          ),
        ),
        para(
          label(
            "一覧のページの後ろに、詳細のページを足します。route には店舗ごとに異なる値を付けます。close に一覧のアドレスを some で渡すと、見出しの右に閉じるボタンが付きます。閉じるボタンは普通のリンクなので、押すと stores.html を読み直し、一覧だけの最初の状態に戻ります。",
            "Add the detail page after the list page. Give route a different value for each store. Passing the list's address to close, wrapped in some, puts a close button beside the title. The close button is an ordinary link: it reloads stores.html and returns to the first state, the list alone.",
          ),
        ),
        source(
          [
            "const detailPage = (store: Store) => ({",
            "  route: `${home}#${store.id}`,",
            "  title: store.name,",
            "  close: some(home),",
            "  wide: false,",
            "  body: [text(store.address)],",
            "});",
          ].join("\n"),
        ),
        h3(
          label(
            "画面全体を書き換える",
            "Rewrite the whole screen",
          ),
        ),
        para(
          label(
            "view を次のものに置き換えます。変わるのは最後の pages だけです。pipe で selected を matchOption に渡し、値がない場合の処理とある場合の処理をその順で書きます。none なら一覧だけ、some なら一覧と詳細の2枚です。",
            "Replace view with the following. Only pages at the end changes. pipe hands selected to matchOption, which takes what to do when there is no value and when there is one, in that order: none gives the list alone, some gives the list and the detail.",
          ),
        ),
        source(
          [
            "const view = (model: Model): Html<Msg> =>",
            "  shell<Msg>({",
            '    brand: "Stores",',
            "    home,",
            "    atHome: true,",
            "    nav: {",
            "      groups: [",
            "        {",
            '          label: "Stores",',
            '          items: [{ label: "All stores", href: some(home), children: [] }],',
            "        },",
            "      ],",
            "      resolve: (path) => path,",
            "      current: (path) => path === home,",
            "      toggle: false,",
            "      numbered: false,",
            '      label: "Contents",',
            "    },",
            "    folded: model.folded,",
            '    fold: [onClick<Msg>({ kind: "fold" })],',
            "    foot: [],",
            "    drawer: none(),",
            "    pages: pipe(",
            "      model.selected,",
            "      matchOption(",
            "        () => [listPage],",
            "        (store: Store) => [listPage, detailPage(store)],",
            "      ),",
            "    ),",
            "  });",
          ].join("\n"),
        ),
        h3(
          label(
            "もう一度確かめる",
            "Check again",
          ),
        ),
        para(
          label(
            "もう一度まとめ直して、ブラウザーを再読み込みします。",
            "Bundle again and reload the browser.",
          ),
        ),
        plainSource(
          "npx tsc --noEmit --strict --target es2022 --module esnext --moduleResolution bundler --lib es2022,dom --skipLibCheck stores.ts\nnpx esbuild stores.ts --bundle --format=esm --outfile=stores.js",
        ),
        para(
          label(
            "一覧と詳細が横に並ぶよう、ブラウザーのウィンドウを広げておきます。Shibuya の Open を押すと、一覧の右に Shibuya の詳細が開きます。続けて Ueno の Open を押すと、一覧はそのままで、右の列が Ueno に入れ替わります。ここまで動けば完成です。",
            "Widen the browser window so the list and the detail fit side by side. Press Open on Shibuya and its details open to the right of the list. Press Open on Ueno next: the list stays, and the right column becomes Ueno. If it does, you are done.",
          ),
        ),
        para(
          label(
            "ウィンドウが狭いと、詳細の列は画面の外の右側に開きます。この例には開いた列まで自動で送る処理がないので、右へスクロールして確かめてください。",
            "In a narrow window the detail column opens off screen to the right. This example does not scroll to a newly opened column, so scroll right to see it.",
          ),
        ),
        h2(
          label("次に読む", "What to read next"),
        ),
        para(
          label(
            "列がどう開き、どう入れ替わるかの決まりは",
            "The rules for how columns open and replace one another are in ",
          ),
          link(
            "open",
            label(
              "右に開く",
              "Opening to the right",
            ),
          ),
          label(
            "に、shell に渡せる項目は",
            "; what shell accepts is in ",
          ),
          link(
            "shell",
            label(
              "標準レイアウトの実装",
              "Using the shell",
            ),
          ),
          label(
            "にあります。同じ形を大きくした画面は",
            ". A larger screen of the same shape is ",
          ),
          link(
            "tpl-business",
            label(
              "業務アプリ",
              "the business application example",
            ),
          ),
          label("で見られます。", "."),
        ),
      ],
    },
  ];
};

export const extending = (label: Label): Page => {
  const title = label(
    "共通の部品を追加する",
    "Adding a shared component",
  );
  return {
    id: "adding-components",
    title,
    group: label("コンポーネント", "Components"),
    wide: false,
    body: ({ link }) => [
      h1(title),
      para(
        label(
          "たとえば店舗の設定で「営業中」を切り替えるなら、",
          "For an opening-hours setting, start with the ",
        ),
        link(
          "properties",
          label("設定項目", "property list"),
        ),
        label(
          "の toggle を使います。店舗名や現在の値、変更時の処理はアプリから渡します。同じ操作は別の画面でも同じ部品で表せます。",
          " and its toggle. Pass the store’s label, current value and change message from the application. Another settings screen can use the same control with its own data.",
        ),
      ),
      h2(
        label(
          "必要な操作が見つからないとき",
          "When the catalog has no matching control",
        ),
      ),
      para(
        label(
          "画面ごとに専用の CSS クラスを足すと、同じ操作の見た目や使い方が画面によって変わります。足りない部品は plggmatic に追加し、役割を利用先に依存しない言葉で決めます。たとえば「店舗の編集ボタン」なら、部品が受け取るのは店舗データではなく、ラベル、無効状態、押したときのメッセージです。",
          "A CSS class used on just one screen can make the same action look or behave differently elsewhere. Put the missing control in plggmatic and describe its role in terms that apply across screens. An edit button needs a label, a disabled state and a message to send when pressed. The screen can keep the store record in its own model.",
        ),
      ),
      para(
        label(
          "新しい部品は packages/plggmatic/src/Component に、props から Html<Msg> を返す関数として追加します。構造と操作に必要な CSS はシステム側に、線や色、余白はスキン側に置きます。部品名や CSS クラスを使う側で書き直さずに済むよう、必要な関数やフックをパッケージの公開 API からエクスポートします。",
          "Add the component under packages/plggmatic/src/Component as a function from props to Html<Msg>. Put structural rules in the system stylesheet and visual rules in the appearance stylesheet. Export the component and any public hooks from the package so callers can import them.",
        ),
      ),
      para(
        label(
          "部品のテストでラベル、状態、操作を確認します。最後にカタログへ日英の説明と操作できる見本を加え、両方のスキンで確かめます。利用する画面はこの公開部品を呼び出します。",
          "Test the label, states and actions. Add a catalog page with instructions in both languages and a working example, then try it in both skins. Screens can now import the same component.",
        ),
      ),
    ],
  };
};

export const scheduledExample = (
  label: Label,
): Page => {
  const title = label(
    "宣言から一覧と詳細を作る",
    "Build a list and detail view from a declaration",
  );
  return {
    id: "declarations",
    title,
    group: label("レイアウト", "Layout"),
    wide: true,
    body: ({ link, assetBase }) => [
      h1(title),
      para(
        label(
          "declare でメニュー、一覧、検索をデータとして記述します。schedule は選択の状態を管理し、状態と URL を相互に変換します。その結果を multiColumn に渡すと、一覧と選んだ項目の詳細が列に並びます。",
          "Use declare to describe your menu, collections and search. schedule manages selection and translates between application state and the URL. Pass the result to multiColumn to show the list and its selected record side by side.",
        ),
      ),
      para(
        link(
          "shell",
          label(
            "標準レイアウトの実装",
            "With the shell",
          ),
        ),
        label(
          "では開いているページの並びをアプリが組み立てますが、この方法では選択と URL の対応を schedule が受け持ちます。一覧から1件を開き、別の1件を選ぶと詳細が入れ替わる振る舞いは",
          ", your application supplies the ordered pages; here schedule keeps the selection and the URL in step. Opening one record from a list and replacing it with another follows ",
        ),
        link(
          "open",
          label(
            "右に開く",
            "Opening the next column",
          ),
        ),
        label(
          "と同じです。この方法を広げた完成例が",
          ". A finished screen that extends this approach is ",
        ),
        link(
          "tpl-business",
          label(
            "業務アプリ",
            "Business application",
          ),
        ),
        label("です。", "."),
      ),
      para(
        label(
          "一覧の検索欄に語句を入れ、残った行を選んで詳細を開いてください。別タブで試すと、検索語や選択が URL に反映される様子を確認できます。",
          "Enter a search term and open a matching record. Open the example in its own tab to watch the address change with the query and selection.",
        ),
      ),
      screen(
        assetBase + "demo3.html",
        label("標本の検索", "Specimen search"),
        label(
          "新しいタブで開く",
          "Open in a new tab",
        ),
      ),
      h2(
        label(
          "データと描画をつなぐ",
          "Connect data to a renderer",
        ),
      ),
      para(
        label(
          "declare にメニューと collection を渡します。各 collection は source でデータを読み、toRow で識別子や表示名を取り出します。query を指定すると検索欄が付き、child を指定すると選択した項目から次の一覧へ進めます。",
          "Pass a menu and collections to declare. A collection reads records through its source and uses toRow to give each one an ID and label. Add a query for filtering or a child collection to drill down from a selected row.",
        ),
      ),
      source(
        [
          'import { declare, menu, menuEntry, collection, makeRow, sync, query, schedule, multiColumn } from "plggmatic";',
          'import { application } from "plgg-view/client";',
          "",
          "const declaration = declare({",
          '  title: "Field Notes",',
          '  menu: menu([menuEntry("Plants", "plants")]),',
          "  collections: [collection<string>({",
          '    id: "plants", title: "Plants",',
          '    source: sync(() => ["Fern", "Moss"]),',
          "    toRow: name => makeRow(name, name),",
          '    query: query("Filter plants"),',
          "  })],",
          "});",
          "const program = schedule(declaration);",
          "application({",
          "  ...program,",
          "  view: model => multiColumn(program.scene(model)),",
          "})(document.body);",
        ].join("\n"),
      ),
      para(
        label(
          "schedule は初期状態、更新処理、URL との変換、描画用の scene を組み立てます。同じ scene を renderMode で単列にも複数列にも描けます。画面のモードをアプリで別に持てば、表示を切り替えても検索語や選択を引き継げます。",
          "schedule derives initialization, updates, URL handling and a scene to draw. renderMode can display that scene in one column or several. Keep the mode alongside the scheduled model to retain the query and selection when switching views.",
        ),
      ),
      h2(
        label(
          "データの取得と操作",
          "Loading and changing records",
        ),
      ),
      para(
        label(
          "手元の配列は sync、通信を伴う読み込みは async で渡します。外部から行を供給する場合は dynamic と withRows を使います。複数のコレクションで同じバックエンドを使う場合は、ホストに登録した adapter を指定できます。",
          "Use sync for an in-memory list or async for a deferred read. Use dynamic with withRows when the host supplies updated rows. Collections that share a backend can use an adapter registered by the host.",
        ),
      ),
      para(
        label(
          "Field Notes ではセクションを選び、ノートを開けます。actions で作成・更新・削除を宣言し、confirm で確認の文言を指定できます。別の一覧への入口をタイルで並べるには、collection の board を有効にします。",
          "In Field Notes, choose a section and open a note. Declare create, update or delete operations in actions and supply confirmation text with confirm. To present navigation tiles, enable board on a collection.",
        ),
      ),
      screen(
        assetBase + "reference.html",
        "Field Notes",
        label(
          "新しいタブで開く",
          "Open in a new tab",
        ),
      ),
      h2(
        label(
          "画面から操作できることを取り出す",
          "Expose the actions available in a scene",
        ),
      ),
      para(
        label(
          "catalogOf(scene) は、その時点で開いているメニュー、一覧、詳細などに対応するツールを返します。複数の操作を記述したフローは readFlow で検査できます。runFlow は取り消せない操作の確認に達すると停止し、呼び出し側の確認を待ちます。",
          "catalogOf(scene) returns tools for the menu, lists and details currently open. Use readFlow to check a script that combines several operations. When runFlow reaches a destructive action requiring confirmation, it returns the prompt for the caller to handle.",
        ),
      ),
    ],
  };
};
