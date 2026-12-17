import { mcpServer } from "./mcpServer.ts";
import { joinedTo } from "../../sites.ts";

const english = process.env.SITE_LOCALE === "en";
const label = (ja: string, en: string) =>
  english ? en : ja;
const item = (
  link: string,
  ja: string,
  en: string,
) => ({ text: label(ja, en), link, items: [] });
export default {
  title: "plgg-flow",
  copyright: "qmu co.,Inc.",
  description: label(
    "ノードと接続をテキストで記述し、立体や自動配置の図として対話的に確認・編集できます。",
    "Write diagrams in text and explore their connections and data.",
  ),
  base: english ? "/en/" : "/",
  nav: [],
  sidebar: [
    {
      text: label("はじめに", "Getting started"),
      items: [
        item(
          "/guide/gallery",
          "3 つの図を読む",
          "Read three diagrams",
        ),
        item(
          "/guide/camera",
          "配置と視点",
          "Position and camera",
        ),
        item(
          "/guide/dsl",
          "DSL の構文",
          "DSL syntax",
        ),
        item(
          "/guide/editor",
          "エディター",
          "Editor",
        ),
      ],
    },
    {
      text: label(
        "チャート・グラフを描く",
        "Chart layouts",
      ),
      items: [
        item(
          "/guide/charts",
          "チャートの選び方と構文",
          "Choose a chart layout",
        ),
        item(
          "/plots/options",
          "複数の評価軸で案を比べる（散布図）",
          "Compare alternatives",
        ),
        item(
          "/plots/conditions",
          "条件と円の大きさで絞り込む（バブルチャート）",
          "Set limits and size markers",
        ),
        item(
          "/plots/quadrant",
          "効果と手間で優先度を分ける（4 象限プロット）",
          "Compare impact and effort",
        ),
        item(
          "/plots/bars",
          "2 つの分類軸で量を比べる（棒グラフ）",
          "Compare quantities with bars",
        ),
        item(
          "/plots/area",
          "推移を系列ごとに奥へ並べる（面グラフ）",
          "Follow a series in depth",
        ),
        item(
          "/plots/line",
          "推移を折れ線で見比べる（折れ線グラフ）",
          "Compare trends with lines",
        ),
        item(
          "/plots/stack",
          "合計と内訳を積み上げて見る（積み上げグラフ）",
          "Read totals and contributions",
        ),
        item(
          "/plots/radar",
          "複数の評価軸で比べる（レーダーチャート）",
          "Compare profiles on a radar chart",
        ),
        item(
          "/plots/pie",
          "全体に対する割合を見る（円グラフ）",
          "Compare shares of a whole",
        ),
        item(
          "/plots/tree",
          "階層ごとの内訳を見る（ツリー図）",
          "Break a whole into parts",
        ),
        item(
          "/plots/sankey",
          "量の配分と流れを追う（サンキー図）",
          "Follow a quantity through a network",
        ),
        item(
          "/plots/sequence",
          "処理の順序とやりとり（シーケンス図）",
          "Read a message sequence",
        ),
        item(
          "/plots/timeline",
          "工程の期間と依存関係（タイムライン）",
          "Place tasks on a timeline",
        ),
      ],
    },
    {
      text: label(
        "ノードを配置する",
        "Arrange nodes",
      ),
      items: [
        item(
          "/samples/space",
          "立体交差",
          "Depth at a crossing",
        ),
        item(
          "/samples/layered",
          "自動配置",
          "Automatic layout",
        ),
        item(
          "/samples/layers",
          "レイヤーに分ける",
          "One board per layer",
        ),
        item(
          "/samples/rooms",
          "部屋に分ける",
          "Rooms by category",
        ),
        item(
          "/samples/dimensions",
          "4 つ目の軸で地域を比べる",
          "Compare regions",
        ),
      ],
    },
    {
      text: label(
        "接続と編集",
        "Connect and edit",
      ),
      items: [
        item(
          "/samples/split",
          "接続へのノード挿入",
          "Insert a node on an edge",
        ),
        item(
          "/samples/reconnect",
          "接続先の変更",
          "Change a destination",
        ),
        item(
          "/samples/cycles",
          "循環の防止",
          "Prevent cycles",
        ),
        item(
          "/samples/limit",
          "出力数の制限",
          "Limit outgoing edges",
        ),
        item(
          "/samples/bypass",
          "中間ノードの削除",
          "Bypass a node",
        ),
        item(
          "/samples/routes",
          "接続の経路",
          "Choose an edge route",
        ),
        item(
          "/samples/labels",
          "接続のラベル",
          "Label an edge",
        ),
        item(
          "/samples/trace",
          "接続をたどる",
          "Follow connections",
        ),
        item(
          "/samples/snap",
          "グリッド吸着",
          "Snap to a grid",
        ),
        item(
          "/samples/resize",
          "ノードのリサイズ",
          "Resize a card",
        ),
        item(
          "/samples/rename",
          "ノードの表示名を編集",
          "Edit a label",
        ),
        item(
          "/samples/copy",
          "コピーと貼り付け",
          "Copy a node",
        ),
        item(
          "/samples/compute",
          "計算ノード",
          "Sum two inputs",
        ),
        item(
          "/samples/collapse",
          "分岐の折りたたみ",
          "Fold a branch",
        ),
        item(
          "/samples/group",
          "グループとネスト",
          "Nest groups",
        ),
        item(
          "/samples/layout",
          "階層レイアウト",
          "Rearrange a graph",
        ),
        item(
          "/samples/outline",
          "グループ一覧",
          "Browse a group outline",
        ),
        item(
          "/samples/overview",
          "ミニマップ",
          "Navigate with the minimap",
        ),
        item(
          "/samples/motion",
          "フローのアニメーション",
          "Animate the flow",
        ),
      ],
    },
    {
      text: label(
        "履歴と保存",
        "History and storage",
      ),
      items: [
        item(
          "/samples/history",
          "元に戻す・やり直す",
          "Undo and redo",
        ),
        item(
          "/samples/checkpoint",
          "スナップショット",
          "Restore a snapshot",
        ),
        item(
          "/samples/revisions",
          "編集履歴",
          "Inspect a node’s history",
        ),
        item(
          "/samples/files",
          "保存と読み込み",
          "Save and load",
        ),
      ],
    },
    {
      text: label(
        "システム構成図",
        "Architecture diagrams",
      ),
      items: [
        item(
          "/architectures/clean",
          "クリーンアーキテクチャ",
          "Clean architecture",
        ),
        item(
          "/architectures/data-platform",
          "データ基盤",
          "A data platform",
        ),
        item(
          "/architectures/ec-3tier",
          "通販サイトの 3 層構成",
          "Three tiers of a storefront",
        ),
        item(
          "/architectures/ml-system",
          "機械学習システム",
          "A machine learning system",
        ),
        item(
          "/architectures/mobile-mvvm",
          "モバイルアプリ（MVVM）",
          "A mobile app using MVVM",
        ),
        item(
          "/architectures/network-zones",
          "ネットワークのゾーン分離",
          "Network zones",
        ),
        item(
          "/architectures/services-3axis",
          "サービス × 層 × 環境",
          "Services by layer and environment",
        ),
        item(
          "/architectures/services-4axis",
          "サービス × 層 × 環境 × 地域",
          "Compare deployments across regions",
        ),
        item(
          "/architectures/tcpip",
          "TCP/IP の 4 層モデル",
          "The four TCP/IP layers",
        ),
        item(
          "/architectures/web-infra",
          "Web システムの構成",
          "Web infrastructure",
        ),
      ],
    },
    {
      text: label(
        "分野別の実例",
        "Worked examples",
      ),
      items: [
        item(
          "/subjects/curriculum",
          "履修科目の前提関係",
          "Course prerequisites",
        ),
        item(
          "/subjects/environments",
          "環境ごとのサービス構成",
          "Compare service environments",
        ),
        item(
          "/subjects/incident",
          "障害対応の連携フロー",
          "Incident response",
        ),
        item(
          "/subjects/lineage",
          "データリネージと機密区分",
          "Trace data lineage",
        ),
        item(
          "/subjects/modules",
          "モジュールの依存関係",
          "Module dependencies",
        ),
        item(
          "/subjects/network",
          "拠点間のネットワーク経路",
          "Network paths",
        ),
        item(
          "/subjects/org",
          "組織と案件の担当関係",
          "People and projects",
        ),
        item(
          "/subjects/release",
          "チームとリリース工程",
          "Teams and release stages",
        ),
        item(
          "/subjects/supply",
          "製造から販売までの供給網",
          "A supply network",
        ),
        item(
          "/subjects/tiers",
          "Web サービスの 3 層構造",
          "Layers of a web service",
        ),
      ],
    },
  ],
  languages: [
    {
      label: "日本語",
      base: "/",
      code: "ja",
      prompt: "言語を選択",
    },
    {
      label: "English",
      base: "/en/",
      code: "en",
      prompt: "Select language",
    },
  ],
  mcp: mcpServer,
  social: [
    {
      icon: "github",
      link: "https://github.com/qmu/plgg",
    },
  ],
  dev: {
    allowedHosts: (
      process.env.SITE_DEV_HOSTS ?? ""
    )
      .split(",")
      .map((host) => host.trim())
      .filter((host) => host !== ""),
  },
  ...joinedTo("https://plgg-flow.qmu.co.jp"),
  // the public origin: canonical links are absolute
  // and the build writes the sitemap and robots.txt line
  url: "https://plgg-flow.qmu.co.jp",
  pwa: {},
};
