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
  title: "plgg",
  description: label(
    "TypeScript で、失敗と値の欠けを型として扱うための関数型ツールキット。",
    "A functional toolkit for TypeScript that makes failure and absence part of the type.",
  ),
  base: english ? "/en/" : "/",
  nav: [],
  sidebarStyle: "tree",
  sidebarGroups: "toggle",
  controls: "sidebar",
  sidebar: [
    {
      text: label("はじめに", "Getting started"),
      items: [
        item("/", "plgg とは", "What is plgg"),
        item(
          "/getting-started/",
          "はじめに",
          "Getting started",
        ),
      ],
    },
    {
      text: label("概念", "Concepts"),
      items: [
        item(
          "/concepts/types/",
          "型を先に定義する",
          "Types first",
        ),
        item(
          "/concepts/option-result/",
          "Option と Result",
          "Option and Result",
        ),
        item(
          "/concepts/composition/",
          "pipe・cast・proc",
          "pipe, cast and proc",
        ),
        item("/concepts/match/", "match", "match"),
        item(
          "/concepts/async/",
          "非同期処理",
          "Asynchronous code",
        ),
      ],
    },
    {
      text: label("パッケージ", "Packages"),
      items: [
        item(
          "/packages/",
          "パッケージの一覧",
          "All packages",
        ),
        item("/packages/plgg/", "plgg", "plgg"),
        item(
          "/packages/server/",
          "サーバーとクライアント",
          "Server and client",
        ),
        item(
          "/packages/sql/",
          "データベース",
          "Databases",
        ),
        item("/packages/view/", "画面", "User interfaces"),
        item(
          "/packages/docs/",
          "文書とサイト",
          "Documents and sites",
        ),
        item(
          "/packages/tools/",
          "開発ツール",
          "Developer tools",
        ),
        item("/packages/ai/", "AI", "AI"),
      ],
    },
    {
      text: label("開発", "Development"),
      items: [
        item(
          "/contributing/",
          "開発に参加する",
          "Contributing",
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
