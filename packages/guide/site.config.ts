import { mcpServer } from "./mcpServer.ts";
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
  copyright: "qmu co.,Inc.",
  description: label(
    "TypeScript で、失敗や値の不在を型として扱うための関数型ツールキット。",
    "A functional toolkit for TypeScript that makes failure and absence part of the type.",
  ),
  base: english ? "/en/" : "/",
  nav: [],
  sidebar: [
    {
      text: label("導入", "Introduction"),
      items: [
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
        item(
          "/concepts/match/",
          "match",
          "match",
        ),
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
          "パッケージ一覧",
          "All packages",
        ),
      ],
    },
    {
      text: label("基盤", "Core"),
      items: [
        item("/packages/plgg/", "plgg", "plgg"),
      ],
    },
    {
      text: label(
        "サーバーとクライアント",
        "Server and client",
      ),
      items: [
        item(
          "/packages/plgg-http/",
          "plgg-http",
          "plgg-http",
        ),
        item(
          "/packages/plgg-server/",
          "plgg-server",
          "plgg-server",
        ),
        item(
          "/packages/plgg-router/",
          "plgg-router",
          "plgg-router",
        ),
        item(
          "/packages/plgg-fetch/",
          "plgg-fetch",
          "plgg-fetch",
        ),
        item(
          "/packages/plgg-auth/",
          "plgg-auth",
          "plgg-auth",
        ),
      ],
    },
    {
      text: label("データベース", "Databases"),
      items: [
        item(
          "/packages/plgg-sql/",
          "plgg-sql",
          "plgg-sql",
        ),
        item(
          "/packages/plgg-db-migration/",
          "plgg-db-migration",
          "plgg-db-migration",
        ),
      ],
    },
    {
      text: label("UI と描画", "User interfaces"),
      items: [
        item(
          "/packages/plgg-view/",
          "plgg-view",
          "plgg-view",
        ),
        item(
          "/packages/plggstrap/",
          "plggstrap",
          "plggstrap",
        ),
        item(
          "/packages/plgg-flow/",
          "plgg-flow",
          "plgg-flow",
        ),
        item(
          "/packages/plgg-board/",
          "plgg-board",
          "plgg-board",
        ),
      ],
    },
    {
      text: label(
        "文書とサイト",
        "Documents and sites",
      ),
      items: [
        item(
          "/packages/plggpress/",
          "plggpress",
          "plggpress",
        ),
        item(
          "/packages/plgg-md/",
          "plgg-md",
          "plgg-md",
        ),
        item(
          "/packages/plgg-highlight/",
          "plgg-highlight",
          "plgg-highlight",
        ),
        item(
          "/packages/plgg-cms/",
          "plgg-cms",
          "plgg-cms",
        ),
      ],
    },
    {
      text: label(
        "開発ツール",
        "Developer tools",
      ),
      items: [
        item(
          "/packages/plgg-cli/",
          "plgg-cli",
          "plgg-cli",
        ),
        item(
          "/packages/plgg-test/",
          "plgg-test",
          "plgg-test",
        ),
        item(
          "/packages/plgg-bundle/",
          "plgg-bundle",
          "plgg-bundle",
        ),
        item(
          "/packages/plgg-parser/",
          "plgg-parser",
          "plgg-parser",
        ),
      ],
    },
    {
      text: label("AI", "AI"),
      items: [
        item(
          "/packages/plgg-kit/",
          "plgg-kit",
          "plgg-kit",
        ),
        item(
          "/packages/plgg-mcp/",
          "plgg-mcp",
          "plgg-mcp",
        ),
        item(
          "/packages/plgg-foundry/",
          "plgg-foundry",
          "plgg-foundry",
        ),
        item(
          "/packages/plgg-token-metering/",
          "plgg-token-metering",
          "plgg-token-metering",
        ),
      ],
    },
    {
      text: label(
        "中間表現",
        "Intermediate representations",
      ),
      items: [
        item(
          "/packages/plgg-ir-syntax/",
          "plgg-ir-syntax",
          "plgg-ir-syntax",
        ),
        item(
          "/packages/plgg-ir-language/",
          "plgg-ir-language",
          "plgg-ir-language",
        ),
        item(
          "/packages/plgg-ir-diagram/",
          "plgg-ir-diagram",
          "plgg-ir-diagram",
        ),
        item(
          "/packages/plgg-ir-manifest/",
          "plgg-ir-manifest",
          "plgg-ir-manifest",
        ),
        item(
          "/packages/plgg-ir-thesis/",
          "plgg-ir-thesis",
          "plgg-ir-thesis",
        ),
        item(
          "/packages/plgg-ir-thesis-proof/",
          "plgg-ir-thesis-proof",
          "plgg-ir-thesis-proof",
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
    allowedHosts: [
      "localhost",
      "plgg-guide.qmu.dev",
    ],
  },
  ...joinedTo("https://plgg.qmu.co.jp"),
  // installable, and pages once read stay readable
  // offline
  // the public origin: canonical links are absolute
  // and the build writes the sitemap and robots.txt line
  url: "https://plgg.qmu.co.jp",
  pwa: {},
} satisfies SiteConfigInput;

export const site = defineSite(config);
export default config;
