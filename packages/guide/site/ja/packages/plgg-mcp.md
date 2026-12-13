# plgg-mcp

独自のツールやリソースを MCP で公開したり、既存の MCP サーバーを呼び出したりするパッケージです。`2026-07-28` では、各リクエストにバージョンと対応機能を指定します。最初に `server/discover` を呼ぶこともできます。`2025-11-25` と `2025-06-18` では、最初に `initialize` と `notifications/initialized` を送ります。[MCP のバージョン仕様](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)

```sh
npm install plgg-mcp plgg
```

| インポート先    | 使える機能                                                    |
| --------------- | ------------------------------------------------------------- |
| `plgg-mcp`      | ツールとリソースの定義、JSON-RPC の読み書き、クライアント操作 |
| `plgg-mcp/web`  | Fetch ハンドラーと Streamable HTTP クライアント               |
| `plgg-mcp/node` | Node 24 で動く標準入出力（stdio）サーバーと子プロセスへの接続 |

## ツールを公開する

次の例を `echo.ts` に保存し、ES モジュールとしてビルドします。`defineTool` はツールが入力を返す前に `decode` で引数を確認します。ツールを増やすには `withTool`、リソースを追加するには `withResource` を使います。

```ts
import { isErr, ok, pipe } from "plgg";
import {
  asJsonObject,
  defineServer,
  defineTool,
  withTool,
} from "plgg-mcp";
import { serveStdio } from "plgg-mcp/node";

const echo = defineTool({
  descriptor: {
    name: "echo",
    inputSchema: { type: "object" },
    annotations: { readOnlyHint: true },
  },
  decode: asJsonObject,
  run: async (args) =>
    ok({
      content: [
        {
          type: "text",
          text: JSON.stringify(args),
        },
      ],
      structuredContent: args,
    }),
});

if (isErr(echo)) {
  console.error(echo.content);
  process.exitCode = 1;
} else {
  const server = pipe(
    defineServer({ name: "echo", version: "1" }),
    withTool(echo.content),
  );
  await serveStdio(server);
}
```

HTTP で公開する場合は、同じ `server` を `toMcpFetch` に渡し、返されたハンドラーを `/mcp` に割り当てます。許可する Origin と認証情報の確認方法は、公開するアプリ側で設定します。旧 API の `runStdioServer` は、0.2.0 から `plgg-mcp/node` から読み込みます。

## クライアントからツールを呼ぶ

ビルドした `echo` サーバーを `connectStdio` で子プロセスとして起動します。HTTP の `connectHttp(url)` や、同じプロセス内で使う `connectInProcess(server)` でも、接続後は同じ関数で操作できます。`auto` は新しい仕様を試し、相手が旧仕様を使う場合は初期化の手順に切り替えます。バージョンを固定する場合は `eraMode` に指定します。

```ts
import { isErr } from "plgg";
import {
  callTool,
  close,
  listTools,
} from "plgg-mcp";
import { connectStdio } from "plgg-mcp/node";

const connected = await connectStdio("node", {
  args: ["./echo.js"],
  eraMode: "auto",
});
if (isErr(connected)) {
  console.error(connected.content);
} else {
  const client = connected.content;
  try {
    const tools = await listTools()(client);
    if (isErr(tools))
      console.error(tools.content);
    else if (
      tools.content.some(
        ({ name }) => name === "echo",
      )
    ) {
      const called = await callTool("echo", {
        message: "こんにちは",
      })(client);
      console.log(called);
    }
  } finally {
    await close(client);
  }
}
```

通信やプロトコルのエラーは `Err` で返ります。ツール自体が失敗した場合は `Ok` の中で `isError` が `true` になります。ツールはテキストと一緒に `structuredContent` で構造化データを返せます。

## 対応範囲

- **必須（Must）**。新仕様の機能確認と旧 2 版の初期化、ツールの一覧と呼び出し、テキストとバイナリのリソース、リソーステンプレート一覧、HTTP の JSON と SSE、標準入出力、ヘッダー検証、件数を制限したページ取得、キャンセル、キャッシュの指定、追加情報を返して処理を続けるクライアント機能。アプリ側で認証情報を渡したり検証したりできます。
- **選択（Optional）**。プロンプト、`{var}` 付きのリソーステンプレート、MCP Apps の公開、リクエストごとの進捗とログ、変更通知の購読、トレース情報、暗号化した状態を使って処理を再開するサーバー機能、保護リソースのメタデータ、旧仕様のセッション ID。
- **対象外（Deferred）**。Tasks、入力補完、旧式の HTTP+SSE、サーバーからの旧式の roots・sampling・logging、URL を使う入力依頼、MCP Apps の表示環境、OAuth の自動サインイン、完全な JSON Schema 検証、SSE の再開、複数サーバーで共有する永続ストア。

## corpd と hrns につなぐ

- **corpd から plgg を呼ぶ**。固定の HTTPS URL を使い、`initialize` で `2025-06-18` を受け付けます。ツール一覧は 1 ページに収めます。読み取り専用のツールには `readOnlyHint` を付け、corpd が照合する値は `structuredContent` の決まった場所に返します。応答は JSON か、返答後に閉じる SSE を使います。
- **plgg から corpd を呼ぶ**。corpd の `/mcp` に `eraMode: "2025-06-18"` を指定して接続し、`AuthProvider` で呼び出し元の認証情報を渡します。使えるツールは、その資格で取得した一覧を確認します。
- **plgg から hrns を呼ぶ**。`connectStdio` の `auto` で `hrns mcp --root <dir> --read-only` を起動します。`read` に渡すパスは `--root` からの相対パスです。
- **hrns から plgg を呼ぶ**。作業ディレクトリの `.mcp.json` の `mcpServers` に stdio の起動コマンドか HTTP URL を登録し、`--access full --extensions +mcp_servers` を付けて hrns を起動します。[plgg-flow](/packages/plgg-flow/) のコマンドは、stdio で `draw_flow` ツールと `ui://` の画面を公開します。

相互運用テストの実行方法と HTTP の認証については、パッケージの README を参照してください。[plgg-mcp README](https://github.com/qmu/plgg/tree/main/packages/plgg-mcp#interop-recipes)
