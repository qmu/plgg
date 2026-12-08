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
            "Node.js 20 以上と npm を使用します。作成した画面をブラウザーで確認するためのローカルサーバーには Python 3 を使用します。",
            "You need Node.js 20 or later with npm. Python 3 serves the finished screen locally so a browser can open it.",
          ),
        ),
        para(
          label(
            "空のディレクトリを作成し、plgg・plgg-view・plggmatic の 3 パッケージと、型チェックおよびバンドル用の開発ツールをインストールします。以下のコマンドでは、このガイドの手順で動作確認済みのバージョンを指定しています。",
            "Make an empty directory and install the three packages, plus the tools for type checking and bundling. The versions are the ones this guide was checked against.",
          ),
        ),
        plainSource(
          "mkdir stores && cd stores\nnpm init -y\nnpm install plgg@0.0.27 plgg-view@0.1.1 plggmatic@0.5.17\nnpm install --save-dev typescript esbuild",
        ),
        para(
          label(
            "3 つのパッケージの役割分担は",
            "How the three packages relate is described in ",
          ),
          link("aims", label("ねらい", "Aims")),
          label(
            "で説明しています。続けて",
            ". Next, ",
          ),
          link("first-screen", firstTitle),
          label(
            "に進み、この stores ディレクトリに画面を実装します。",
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
            "plggmatic 本体の開発や手元での動作確認を行う場合は、リポジトリをクローンしてビルドします。このガイドの SPA 版カタログは http://localhost:8000/ で開けます。",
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
            "店舗の一覧から、選んだ店舗の詳細を右隣の列に開く画面を作ります。一覧の列は残ったままで、別の店舗を選ぶと右側の詳細列だけが入れ替わります。これが plggmatic の基本パターンです。",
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
            "で作成した stores ディレクトリで行います。まず一覧だけを表示して動かし、次に詳細の列を追加します。",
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
            "stores.ts というファイルを作成し、次の 5 つのパートを順に記述します。",
            "Create a file named stores.ts and add the following five parts in order.",
          ),
        ),
        h3(label("データ", "The data")),
        para(
          label(
            "必要な関数をインポートし、店舗データを用意します。型に Readonly を付けることで、作成後のプロパティへの再代入を TypeScript の型チェックで防げます。",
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
            "Model は画面の状態です。selected は選択中の店舗を表し、未選択の状態があり得るため Option<Store> 型にします。未選択なら none()、選択済みなら some(store) です。null を使わずに「値の不在」を型で表すのが plgg の設計方針です。",
            "Model is the screen's state. selected is the chosen store; since nothing may be chosen yet, it is an Option<Store>: none() before a choice, some(store) after. plgg expresses absence in the type instead of with null.",
          ),
        ),
        para(
          label(
            "Msg は操作によって送出されるメッセージです。update はメッセージと現在の状態を受け取り、新しい状態を返します。既存の状態を直接書き換えることはしません。",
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
            "plggmatic の shell では、各列を 1 つのページオブジェクトとして表します。route は列を識別する文字列で、ページごとに異なる値を指定します。title は列の見出し、body は本文です。一覧は左端の最初の列であり閉じる対象ではないため、close には none() を指定します。",
            "In plggmatic each column is a page. route is the name that tells columns apart, so give each page its own. title is the column's heading and body its content. The list is the first page at the left with nowhere to close to, so close is none().",
          ),
        ),
        para(
          label(
            "本文には itemList コンポーネントで店舗を並べ、各行に button を配置します。ボタンをクリックすると onPress に渡したメッセージが update に届きます。",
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
            "view は状態から画面を描画する関数です。戻り値の Html<Msg> は「Msg を送出できる画面の記述」を表します。shell はサイドバーと列を並べる標準レイアウトで、pages 配列に渡した順に左から列が並びます。まずは一覧の 1 列だけを渡します。",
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
            "kitCss で plggmatic のスタイルシートを読み込み、sandbox でアプリを起動します。sandbox は初期状態 init を描画し、メッセージが届くたびに update と view を実行します。cmdNone() は通信などの副作用がないことを表します。",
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
            "型チェックを実行し、単一の JavaScript ファイルにバンドルしてからローカルサーバーを起動します。",
            "Check the types, bundle into one JavaScript file, and start a local server.",
          ),
        ),
        plainSource(
          "npx tsc --noEmit --strict --target es2022 --module esnext --moduleResolution bundler --lib es2022,dom --skipLibCheck stores.ts\nnpx esbuild stores.ts --bundle --format=esm --outfile=stores.js\npython3 -m http.server 8000",
        ),
        para(
          label(
            "http://localhost:8000/stores.html を開くと、3 つの店舗の一覧が 1 列で表示されます。Open を押すと selected は更新されますが、view がまだ selected を参照していないため画面は変わりません。サーバーは起動したまま次に進みます。",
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
            "一覧ページの後ろに、詳細ページを返す関数を追加します。route には店舗ごとに異なる値を指定します。close に一覧の URL を some(home) で渡すと、列ヘッダーの右端に閉じるボタン（×）が表示されます。この例では閉じるボタンが通常のリンクとして stores.html を開き直すため、一覧だけの初期状態に戻ります。",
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
            "view を次のコードに置き換えます。変更点は末尾の pages だけです。pipe で model.selected を matchOption に渡し、値がない場合とある場合の処理を順に記述します。none なら一覧の 1 列だけ、some なら一覧と詳細の 2 列を返します。",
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
            "再度型チェックとバンドルを実行し、ブラウザーを再読み込みします。",
            "Bundle again and reload the browser.",
          ),
        ),
        plainSource(
          "npx tsc --noEmit --strict --target es2022 --module esnext --moduleResolution bundler --lib es2022,dom --skipLibCheck stores.ts\nnpx esbuild stores.ts --bundle --format=esm --outfile=stores.js",
        ),
        para(
          label(
            "一覧と詳細が横に並ぶよう、ブラウザーのウィンドウを 960px 以上に広げておきます。Shibuya の Open を押すと、一覧の右隣に Shibuya の詳細列が開きます。続けて Ueno の Open を押すと、一覧はそのまま残り、右の列だけが Ueno に入れ替わります。ここまで動作すれば完成です。",
            "Widen the browser window so the list and the detail fit side by side. Press Open on Shibuya and its details open to the right of the list. Press Open on Ueno next: the list stays, and the right column becomes Ueno. If it does, you are done.",
          ),
        ),
        para(
          label(
            "ウィンドウ幅が狭い場合、詳細列は画面外の右側に追加されます。この最小例には新しく開いた列へ自動スクロールする処理を含めていないため、右へ横スクロールして確認してください。",
            "In a narrow window the detail column opens off screen to the right. This example does not scroll to a newly opened column, so scroll right to see it.",
          ),
        ),
        h2(
          label("次に読む", "What to read next"),
        ),
        para(
          label(
            "列の開閉と入れ替えの規則は",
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
            "に、shell に渡せるプロパティは",
            "; what shell accepts is in ",
          ),
          link(
            "shell",
            label(
              "標準レイアウト（shell）",
              "The standard shell",
            ),
          ),
          label(
            "にあります。同じ構成を実用規模に広げた画面例は",
            ". A larger screen of the same shape is ",
          ),
          link(
            "tpl-business",
            label(
              "業務アプリ",
              "the business application example",
            ),
          ),
          label("で確認できます。", "."),
        ),
      ],
    },
  ];
};

export const extending = (label: Label): Page => {
  const title = label(
    "共通コンポーネントを追加する",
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
          "まず既存のコンポーネントで目的の操作を表現できないかを確認します。たとえば店舗の設定画面で「営業中」を切り替えるなら、",
          "For an opening-hours setting, start with the ",
        ),
        link(
          "properties",
          label("設定項目", "property list"),
        ),
        label(
          "の toggle を使います。店舗名や現在値、変更時のメッセージはアプリ側から渡すため、別の設定画面でも同じコンポーネントをそのまま再利用できます。",
          " and its toggle. Pass the store’s label, current value and change message from the application. Another settings screen can use the same control with its own data.",
        ),
      ),
      h2(
        label(
          "plggmatic 本体にコンポーネントを追加する手順",
          "When the catalog has no matching control",
        ),
      ),
      para(
        label(
          "既存のコンポーネントでは対応できない場合でも、アプリの画面ごとに独自の CSS クラスを追加すると、同じ種類の操作の見た目や振る舞いが画面ごとにばらついてしまいます。不足しているコンポーネントは plggmatic 本体に追加し、特定の業務ドメインに依存しない汎用的な役割として設計します。たとえば「店舗の編集ボタン」が必要なら、コンポーネントが受け取るのは店舗データそのものではなく、ラベル文字列、無効状態（disabled）、クリック時に送出するメッセージ（Msg）です。",
          "A CSS class used on just one screen can make the same action look or behave differently elsewhere. Put the missing control in plggmatic and describe its role in terms that apply across screens. An edit button needs a label, a disabled state and a message to send when pressed. The screen can keep the store record in its own model.",
        ),
      ),
      para(
        label(
          "新しいコンポーネントは packages/plggmatic/src/Component 配下に、props から Html<Msg> を返す純粋関数として実装します。寸法や構造に関する CSS はシステム側（systemCss）に、罫線・色・角丸・余白に関する CSS はスキン側（appearanceCss）に記述し、パッケージの公開 API から関数とクラスフックをエクスポートします。",
          "Add the component under packages/plggmatic/src/Component as a function from props to Html<Msg>. Put structural rules in the system stylesheet and visual rules in the appearance stylesheet. Export the component and any public hooks from the package so callers can import them.",
        ),
      ),
      para(
        label(
          "ユニットテストでラベル・状態・属性の出力を検証したうえで、このガイド（packages/plggmatic-example）に日英の解説と動作するサンプルページを追加し、モノトーン・ソフトの両スキンで表示を確認します。各アプリの画面からは公開されたコンポーネントを呼び出して使います。",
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
          "declare でメニュー、コレクション（一覧）、検索条件をデータとして宣言します。schedule は選択状態を管理し、アプリの状態と URL を相互に変換します。その結果を multiColumn に渡すだけで、一覧と選択中のレコード詳細が横並びの列として描画されます。",
          "Use declare to describe your menu, collections and search. schedule manages selection and translates between application state and the URL. Pass the result to multiColumn to show the list and its selected record side by side.",
        ),
      ),
      para(
        link(
          "shell",
          label(
            "標準レイアウト（shell）",
            "With the shell",
          ),
        ),
        label(
          "では開いているページの配列をアプリ側で組み立てますが、この方法では選択状態と URL の同期を schedule が自動で担います。一覧から 1 件を開き、別の 1 件を選ぶと詳細列が入れ替わる動作は",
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
          "と同じです。この仕組みを拡張した完成例が",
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
          "下のデモ（画面の UI は英語）で、一覧の検索欄に語句を入力し、絞り込まれた行を選んで詳細を開いてみてください。「新しいタブで開く」から試すと、検索語や選択行が URL のクエリパラメーターにそのまま反映されることを確認できます。",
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
          "declare にメニューと collections を渡します。各 collection は source でデータを取得し、toRow で識別子と表示名を抽出します。query を指定すると検索欄が追加され、child を指定すると選択した行から次の階層の一覧へ進めます。",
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
          "schedule は初期状態、更新関数、URL との変換、描画用の scene をまとめて導出します。同じ scene を renderMode で 1 列表示にも複数列表示にも描画できるため、表示モードをアプリのモデルに併置すれば、検索語や選択状態を保ったまま表示を切り替えられます。",
          "schedule derives initialization, updates, URL handling and a scene to draw. renderMode can display that scene in one column or several. Keep the mode alongside the scheduled model to retain the query and selection when switching views.",
        ),
      ),
      h2(
        label(
          "データの取得と更新操作",
          "Loading and changing records",
        ),
      ),
      para(
        label(
          "メモリ上の配列は sync、非同期の通信を伴う読み込みは async で渡します。外部から行データを動的に供給する場合は dynamic と withRows を使います。複数のコレクションで同じバックエンドを共有する場合は、ホストに登録した adapter を指定できます。",
          "Use sync for an in-memory list or async for a deferred read. Use dynamic with withRows when the host supplies updated rows. Collections that share a backend can use an adapter registered by the host.",
        ),
      ),
      para(
        label(
          "下の Field Notes デモ（英語 UI）では、セクションを選んでノートを開けます。actions で作成・更新・削除を宣言し、confirm で実行前の確認メッセージを指定できます。別の一覧への入り口をタイル状に並べるには、collection の board を有効にします。",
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
          "現在の画面で実行できる操作を取得する",
          "Expose the actions available in a scene",
        ),
      ),
      para(
        label(
          "catalogOf(scene) は、その時点で開いているメニュー、一覧、詳細などに対して実行可能な操作（ツール一覧）をデータとして返します。複数の操作を組み合わせたフローは readFlow で検査でき、runFlow で実行すると、取り消せない操作の確認ステップに達した時点で一時停止して呼び出し側の確認を待ちます。",
          "catalogOf(scene) returns tools for the menu, lists and details currently open. Use readFlow to check a script that combines several operations. When runFlow reaches a destructive action requiring confirmation, it returns the prompt for the caller to handle.",
        ),
      ),
    ],
  };
};
