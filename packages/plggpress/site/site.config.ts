import { mcpServer } from "./mcpServer.ts";
import { joinedTo } from "../../../sites.ts";
import type { SiteConfigInput } from "plggpress";

const english = process.env.SITE_LOCALE === "en";
const label = (ja: string, en: string) =>
  english ? en : ja;
const item = (
  link: string,
  ja: string,
  en: string,
) => ({
  link,
  text: label(ja, en),
  items: [],
});
export default {
  title: "plggpress",
  copyright: "qmu co.,Inc.",
  description: label(
    "Markdown でページを書き、関連するページを隣の列で開けるサイトを作ります。",
    "Build a Markdown site where readers can open related pages side by side.",
  ),
  base: english ? "/en/" : "/",
  nav: [],
  sidebar: [
    {
      text: label("はじめに", "Getting started"),
      items: [
        item(
          "/start/",
          "最初のサイトを作る",
          "Your first site",
        ),
        item(
          "/columns/",
          "列で読む",
          "Reading in columns",
        ),
      ],
    },
    {
      text: label(
        "ページを書く",
        "Writing pages",
      ),
      items: [
        item(
          "/markdown/",
          "Markdown とリンク",
          "Markdown and links",
        ),
        item(
          "/pricing/",
          "料金データの公開",
          "Publishing pricing data",
        ),
        item(
          "/sheets/",
          "図を載せる",
          "Embedding diagrams",
        ),
        item(
          "/parts/",
          "パーツを登録する",
          "Registering a part",
        ),
      ],
    },
    {
      text: label(
        "サイトを組む",
        "Building a site",
      ),
      items: [
        item(
          "/layout/",
          "サイドバーと外観",
          "Navigation and appearance",
        ),
        item(
          "/joining/",
          "サイトをつなぐ",
          "Joining sites",
        ),
        item(
          "/checks/",
          "リンクとモデルの検証",
          "Checking links and models",
        ),
        item(
          "/operations/",
          "ビルドと公開",
          "Building and publishing",
        ),
      ],
    },
    {
      text: label("リファレンス", "Reference"),
      items: [
        item("/cli/", "CLI リファレンス", "CLI"),
        item(
          "/config/",
          "設定項目",
          "Configuration",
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
  dev: { allowedHosts: [] },
  ...joinedTo("https://plggpress.qmu.co.jp"),
  // the public origin: canonical links are absolute
  // and the build writes the sitemap and robots.txt line
  url: "https://plggpress.qmu.co.jp",
  pwa: {},
} satisfies SiteConfigInput;
