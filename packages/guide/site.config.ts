import { joinedTo } from "../../sites.ts";
import {
  defineSite,
  type SiteConfigInput,
} from "plggpress";

const english = process.env.SITE_LOCALE === "en";
const label = (ja: string, en: string) =>
  english ? en : ja;
const item = (
  link: string,
  ja: string,
  en: string,
) => ({ link, text: label(ja, en), items: [] });
const config = {
  title: label("plgg ガイド", "The plgg guide"),
  description: label(
    "外部入力の検証、非同期処理、SQL、HTTP を、実行できる TypeScript の例で学びます。",
    "Work through input validation, asynchronous operations, SQL and HTTP with executable TypeScript examples.",
  ),
  base: english ? "/en/" : "/",
  nav: [],
  sidebarStyle: "tree",
  sidebarGroups: "toggle",
  controls: "sidebar",
  sidebar: [
    {
      text: label(
        "値と関数",
        "Values and functions",
      ),
      items: [
        item(
          "/",
          "plgg 入門",
          "Getting started with plgg",
        ),
        item(
          "/concepts/validation/",
          "JSON の入力検証",
          "Validating JSON records",
        ),
        item(
          "/concepts/result/",
          "不在と失敗",
          "Absence and failure",
        ),
        item(
          "/concepts/async/",
          "非同期処理の順序と失敗",
          "Sequencing asynchronous work",
        ),
      ],
    },
    {
      text: label(
        "アプリケーション",
        "Applications",
      ),
      items: [
        item(
          "/storage/",
          "SQL とトランザクション",
          "SQL writes and transactions",
        ),
        item(
          "/http/",
          "HTTP API とクライアント",
          "HTTP APIs and clients",
        ),
        item(
          "/views/",
          "URL と画面の状態",
          "Restoring a view from its URL",
        ),
      ],
    },
    {
      text: label(
        "文書と言語処理",
        "Documents and languages",
      ),
      items: [
        item(
          "/publishing/",
          "Markdown の公開と更新",
          "Publishing and updating Markdown",
        ),
        item(
          "/languages/",
          "図の構文・参照・型",
          "Checking diagram sources",
        ),
        item(
          "/model-output/",
          "モデルの構造化出力と実行計画",
          "Model output and execution plans",
        ),
      ],
    },
    {
      text: label("開発", "Development"),
      items: [
        item(
          "/contributing/conventions/",
          "公開 API の変更と検証",
          "Verifying a public API change",
        ),
      ],
    },
    {
      text: label("言語", "Language"),
      items: [
        item(
          english ? "/../" : "/en/",
          "English",
          "日本語",
        ),
      ],
    },
  ],
  social: [
    {
      icon: "github",
      link: "https://github.com/qmu/plgg",
    },
  ],
  dev: {
    allowedHosts: [
      "localhost",
      "plgg-guide.qmu.dev",
    ],
  },
  ...joinedTo("https://plgg.qmu.co.jp"),
} satisfies SiteConfigInput;

export const site = defineSite(config);
export default config;
