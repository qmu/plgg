# plgg-server

Web 標準の `Request`/`Response` で動作する、サーバーサイドの HTTP ルーターとハンドラーです。アプリケーションは `Web => Web` の変換関数を `pipe` で合成して構築し、ハンドラーは失敗を `Result` で返します。Node.js、Bun、Deno、Cloudflare Workers で同じコードがそのまま動作します。

## インストール

```sh
npm install plgg plgg-http plgg-server
```

```plgg-flow
node Req at -208 0 label "Request"
node App at -40 0 label "toFetch(app)"
node Mw at -40 72 label "use（ミドルウェア）"
node Route at -40 155 label "get / post（ルート）"
node Handler at -40 235 label "Handler(Context)"
node Ok at 200 235 label "Ok<HttpResponse>"
node Err at -40 307 label "Err<HttpError>"
node Resp at 200 307 label "Response"
Req -> App
App -> Mw
Mw -> Route step "next()"
Route -> Handler "一致"
Handler -> Ok
Handler -> Err
Ok -> Resp
Err -> Resp "変換"
```

Web 標準の `Request` は `toFetch(app)` に渡され、`use` で登録したミドルウェアを通って一致するルートのハンドラーに届きます。ミドルウェアは `next()` の戻り値としてハンドラーの `Result` を受け取り、`Ok<HttpResponse>` と `Err<HttpError>` のどちらも最終的に Web 標準の `Response` に変換されます。

## 使い方

### ルートを定義する

アプリケーションは `web()` から始め、`get` や `post` でルートを追加します。ハンドラーは `Context` を受け取り、`Promise<Result<HttpResponse, HttpError>>` を返します。パスパラメーターは `param("id")` で `Option` として読み取ります。

### `plgg-server-todo-api.ts`

```ts
import { asObj, asStr, cast, chainOption, decodeJson, err, forProp,
  fromNullable, mapErr, matchOption, ok, pipe, proc, type InvalidError,
  type Obj, type Result, type Str } from "plgg";
import { badRequest, jsonResponse, notFound, statusOf, type HttpError,
  type HttpResponse } from "plgg-http";
import { get, param, post, toFetch, web } from "plgg-server";

type Todo = Obj<{ title: Str }>;
type Reply = Result<HttpResponse, HttpError>;

const asTodo = (v: unknown): Result<Todo, InvalidError> =>
  cast(v, asObj, forProp("title", asStr));

export const todoApi = () => {
  const todos = new Map<string, string>();
  return toFetch(
    pipe(
      web(),
      get("/todos/:id", async (c) =>
        pipe(
          param("id")(c),
          chainOption((id: string) => fromNullable(todos.get(id))),
          matchOption(
            (): Reply => err(notFound("No such todo")),
            (title: string): Reply =>
              ok(jsonResponse({ title })),
          ),
        ),
      ),
      post("/todos", async (c) =>
        pipe(
          await proc(c.req.body, decodeJson, asTodo, (t: Todo) => {
            const id = String(todos.size + 1);
            todos.set(id, t.title.content);
            return jsonResponse({ id }, statusOf(201));
          }),
          mapErr(() => badRequest("title is required")),
        ),
      ),
    ),
  );
};
```

`toFetch` はアプリケーションを `(request: Request) => Promise<Response>` の関数に変換します。ハンドラーが `Err` を返した場合は、エラーの種類に対応する HTTP ステータスのレスポンスに変換されます。

### リクエストを渡してテストする

`toFetch` が返す値は通常の関数であるため、`Request` を直接渡せばポートを開かずにテストできます。

```ts
import assert from "node:assert/strict";
import { todoApi } from "./plgg-server-todo-api.ts";

const api = todoApi();

const created = await api(
  new Request("http://x/todos", {
    method: "POST",
    body: JSON.stringify({ title: "milk" }),
  }),
);
assert.equal(created.status, 201);
assert.deepEqual(await created.json(), { id: "1" });

const found = await api(new Request("http://x/todos/1"));
assert.deepEqual(await found.json(), { title: "milk" });

const missing = await api(new Request("http://x/todos/9"));
assert.equal(missing.status, 404);

const invalid = await api(
  new Request("http://x/todos", {
    method: "POST",
    body: "{}",
  }),
);
assert.equal(invalid.status, 400);
```

### ミドルウェアとサブルーター

`use` はミドルウェアを追加します。ミドルウェアは `next()` で後続の処理を呼び出し、返ってきた `Result` を検査・変換できます。`route` は別の `Web` を指定したパスの配下にマウントします。

```ts
import assert from "node:assert/strict";
import { mapResult, ok, pipe } from "plgg";
import { textResponse, type HttpResponse } from "plgg-http";
import { get, route, toFetch, use, web } from "plgg-server";

const admin = pipe(
  web(),
  get("/stats", async () => ok(textResponse("stats"))),
);

const app = toFetch(
  pipe(
    web(),
    use(async (_c, next) =>
      pipe(
        await next(),
        mapResult(
          (res: HttpResponse): HttpResponse => ({
            ...res,
            headers: {
              ...res.headers,
              "x-powered-by": "plgg",
            },
          }),
        ),
      ),
    ),
    get("/", async () => ok(textResponse("home"))),
    route("/admin", admin),
  ),
);

const home = await app(new Request("http://x/"));
assert.equal(await home.text(), "home");
assert.equal(home.headers.get("x-powered-by"), "plgg");

const stats = await app(new Request("http://x/admin/stats"));
assert.equal(await stats.text(), "stats");
```

## サーバーを起動する

`toFetch` の戻り値は Cloudflare Workers や Deno Deploy の `fetch` ハンドラーとしてそのまま公開できます。Node.js では `plgg-server/node`、Bun では `plgg-server/bun`、Deno では `plgg-server/deno` の `serve` を使います。`pipe(app, toFetch, serve({ port: 3000 }))` のように合成すると、指定したポートで待ち受けを開始します。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `web` | 空のアプリケーションを作成 |
| `get` / `post` / `put` / `patch` / `del` / `head` / `options` / `on` | メソッドごとのルート登録 |
| `use` | ミドルウェアの追加 |
| `route` | 別の `Web` を指定パスの配下にマウント |
| `toFetch` | アプリケーションを `(Request) => Promise<Response>` に変換 |
| `Context` | ハンドラーに渡されるリクエストと状態のコンテキスト |
| `param` / `query` / `header` | `Context` から各値を `Option` で取得 |
| `getState` / `setState` | ミドルウェアとハンドラー間での状態の受け渡し |
| `Handler` / `Middleware` | ハンドラーとミドルウェアの型 |
| `requireRole` / `requireScope` / `guardBy` | 認可チェック用ミドルウェア |
| `issueCsrfToken` / `csrfCookie` / `requireCsrf` | CSRF 対策用ヘルパー |
| `viewResponse` / `pageResponse` / `htmlDocument` | `plgg-view` の `Html` をレスポンスとして返す関数 |
| `renderToString` | ビューを HTML 文字列に描画 |
| `serve`（`plgg-server/node` など） | 各ランタイムで HTTP サーバーを起動 |

`plgg-http` の主要な型と関数（`jsonResponse`・`notFound` など）も、このパッケージから再エクスポートされています。

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

## 関連

- [plgg-http](/packages/plgg-http/)
- [plgg-fetch](/packages/plgg-fetch/)
- [plgg-auth](/packages/plgg-auth/)
- [plgg-view](/packages/plgg-view/)
