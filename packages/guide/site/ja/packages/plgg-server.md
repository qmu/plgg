# plgg-server

Web 標準の `Request`/`Response` で動く、サーバー側のルーターとハンドラーです。アプリケーションは `Web => Web` の関数を `pipe` でつないで作ります。ハンドラーは失敗を例外ではなく `Result` で返します。Node.js、Bun、Deno、Cloudflare Workers で同じコードが動きます。

## インストール

```sh
npm install plgg plgg-http plgg-server
```

```plgg-flow
node Req at -208 0 label "Request"
node App at -40 0 label "toFetch(app)"
node Mw at -40 72 label "use のミドルウェア"
node Route at -40 155 label "get / post のルート"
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

Web 標準の `Request` は上の段の左から入り、`toFetch(app)` から下へミドルウェアを通って、一致したルートのハンドラーに届きます。ハンドラーの `Result` は、右の成功でも下の失敗でも、最後に右下の `Response` になります。ミドルウェアは `next()` の戻り値として、この `Result` を受け取ります。

## 使い方

### ルートを定義する

アプリケーションは `web()` から始め、`get` や `post` でルートを加えます。ハンドラーは `Context` を受け取り、`Promise<Result<HttpResponse, HttpError>>` を返します。パスのパラメーターは `param("id")` で `Option` として読みます。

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

`toFetch` は、アプリケーションを `(request: Request) => Promise<Response>` に変えます。ハンドラーが `Err` を返すと、エラーに対応するステータスのレスポンスになります。

### リクエストを渡して試す

`toFetch` の結果は普通の関数なので、`Request` を渡せばサーバーを起動せずに試せます。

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

### ミドルウェア

`use` はミドルウェアを加えます。ミドルウェアは `next()` で内側を呼び、返ってきた `Result` を調べたり書き換えたりできます。`route` は、別の `Web` をパスの下にまとめて取り付けます。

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

`toFetch` の結果は、Cloudflare Workers や Deno Deploy の `fetch` ハンドラーとしてそのまま使えます。Node.js では `plgg-server/node` の `serve`、Bun と Deno では `plgg-server/bun`・`plgg-server/deno` を使います。`serve({ port: 3000 })` を `pipe(app, toFetch, serve(...))` の最後に置くと、そのポートで待ち受けます。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `web` | 空のアプリケーションを作る |
| `get` / `post` / `put` / `patch` / `del` / `head` / `options` / `on` | ルートを加える |
| `use` | ミドルウェアを加える |
| `route` | 別の `Web` をパスの下に取り付ける |
| `toFetch` | アプリケーションを `(Request) => Promise<Response>` にする |
| `Context` | ハンドラーが受け取る、リクエストと状態 |
| `param` / `query` / `header` | `Context` から値を `Option` で読む |
| `getState` / `setState` | ミドルウェアとハンドラーの間で値を受け渡す |
| `Handler` / `Middleware` | ハンドラーとミドルウェアの型 |
| `requireRole` / `requireScope` / `guardBy` | 認可のガード |
| `issueCsrfToken` / `csrfCookie` / `requireCsrf` | CSRF 対策 |
| `viewResponse` / `pageResponse` / `htmlDocument` | `plgg-view` の画面を HTML で返す |
| `renderToString` | ビューを HTML 文字列にする |
| `serve`（`plgg-server/node`） | Node.js で待ち受ける |

`plgg-http` の型と関数（`jsonResponse`・`notFound` など）も、このパッケージから再エクスポートされています。

## 注意

実験的なパッケージです。公開 API は変わることがあります。

## 関連

- [plgg-http](/packages/plgg-http/)
- [plgg-fetch](/packages/plgg-fetch/)
- [plgg-auth](/packages/plgg-auth/)
- [plgg-view](/packages/plgg-view/)
