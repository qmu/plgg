import {
  test,
  check,
  all,
  toBe,
} from "plgg-test";
import { renderToString } from "plgg-view";
import {
  connectorMenu,
  connectorMenuCss,
  connectorFieldClass,
} from "plggmatic/Component/usecase/connectorMenu";

const html = renderToString(
  connectorMenu({
    label: "MCP サーバーに接続",
    heading: "MCP サーバー",
    lead: "このサイトの記事を AI エージェントから検索できます。",
    opens: "down",
    copyLabel: "コピー",
    copied: "コピーしました",
    fields: [
      {
        label: "エンドポイント",
        value: "https://mcp.example.com/mcp",
      },
    ],
  }),
);

test("connectorMenu is a native disclosure", () =>
  all([
    check(
      html.startsWith("<details"),
      toBe(true),
    ),
    check(
      html.includes('data-opens="down"'),
      toBe(true),
    ),
    check(
      html.includes(
        'aria-label="MCP サーバーに接続"',
      ),
      toBe(true),
    ),
  ]));

test("connectorMenu shows each field to copy", () =>
  all([
    check(
      html.includes(connectorFieldClass),
      toBe(true),
    ),
    check(
      html.includes(
        "https://mcp.example.com/mcp",
      ),
      toBe(true),
    ),
    check(
      html.includes(
        'data-copy="https://mcp.example.com/mcp"',
      ),
      toBe(true),
    ),
    check(
      html.includes(
        'data-copied="コピーしました"',
      ),
      toBe(true),
    ),
    check(
      connectorMenuCss.includes(
        "user-select:all",
      ),
      toBe(true),
    ),
  ]));
