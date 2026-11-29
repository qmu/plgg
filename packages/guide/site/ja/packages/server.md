# サーバーとクライアント

| パッケージ | 役割 |
| --- | --- |
| `plgg-http` | リクエスト・レスポンス・ステータス・HTTP エラーの型。サーバーとクライアントが共有します。 |
| `plgg-server` | ルーティング、ミドルウェア、ハンドラー。Web 標準の `Request`/`Response` で動きます。 |
| `plgg-router` | パスのパターンとクエリ文字列を扱う純粋な関数。ブラウザーでも使えます。 |
| `plgg-fetch` | 型付きの HTTP クライアント。失敗を `Result` で返します。 |

```sh
npm install plgg plgg-http plgg-server plgg-fetch
```

## サーバーを書く

アプリケーションは `web()` から始め、`get` や `post` でルートを加えていきます。ハンドラーは `Context` を受け取り、`Promise<Result<HttpResponse, HttpError>>` を返します。

### `todo-api.ts`

```ts
import {
  asObj,
  asStr,
  cast,
  chainOption,
  decodeJson,
  err,
  forProp,
  fromNullable,
  mapErr,
  matchOption,
  ok,
  pipe,
  proc,
  type InvalidError,
  type Obj,
  type Result,
  type Str,
} from "plgg";
import {
  badRequest,
  jsonResponse,
  notFound,
  statusOf,
  type HttpError,
  type HttpResponse,
} from "plgg-http";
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

`toFetch` は、アプリケーションを `(request: Request) => Promise<Response>` に変えます。この形の関数は、Cloudflare Workers や Deno、Bun でそのまま使えます。Node.js では `plgg-server` の `serve` で起動します。

## 呼び出してみる

`Request` を作って渡せば、サーバーを起動せずに試せます。

```ts
import assert from "node:assert/strict";
import { todoApi } from "./todo-api.ts";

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

## HTTP エラー

`plgg-http` には、よく使うエラーを作る関数があります。ハンドラーが `Err` を返すと、`plgg-server` が対応するステータスのレスポンスにします。

| 関数 | ステータス |
| --- | --- |
| `badRequest(message)` | 400 |
| `unauthorized(message)` | 401 |
| `forbidden(message)` | 403 |
| `notFound(message)` | 404 |
| `methodNotAllowed(message)` | 405 |
| `statusError(status, message)` | 任意 |
| `internalError(message)` | 500 |

ドメインの失敗は、ハンドラーの最後で一度だけ `mapErr` を使って HTTP エラーに変えます。

## クライアント

`plgg-fetch` の `get`・`post` などは、ネットワークの失敗を例外ではなく `Err` で返します。`decodeJsonBody` は、レスポンスの本文をキャスターで検証します。

```ts
import assert from "node:assert/strict";
import { asObj, asSoftStr, cast, forProp, isOk } from "plgg";
import { decodeJsonBody, get } from "plgg-fetch";
import { todoApi } from "./todo-api.ts";

const api = todoApi();
await api(
  new Request("http://x/todos", {
    method: "POST",
    body: JSON.stringify({ title: "tea" }),
  }),
);
globalThis.fetch = (input, init) =>
  api(new Request(input, init));

const asTitle = (v: unknown) =>
  cast(v, asObj, forProp("title", asSoftStr));

const res = await get("http://x/todos/1");
assert.ok(isOk(res));
const body = decodeJsonBody(asTitle)(res.content);
assert.ok(isOk(body));
assert.equal(body.content.title, "tea");
```

## 次に読む

- [データベース](/packages/sql/)
- [画面](/packages/view/)
