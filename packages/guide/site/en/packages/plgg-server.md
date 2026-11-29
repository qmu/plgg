# plgg-server

A server-side router and request handler on the Web-standard `Request`/`Response`. You build an application by joining `Web => Web` functions with `pipe`. Handlers return failures as a `Result`, not by throwing. The same code runs on Node.js, Bun, Deno, and Cloudflare Workers.

## Install

```sh
npm install plgg plgg-http plgg-server
```

```plgg-flow
node Req at -208 0 label "Request"
node App at -40 0 label "toFetch(app)"
node Mw at -40 72 label "use middleware"
node Route at -40 155 label "get / post route"
node Handler at -40 235 label "Handler(Context)"
node Ok at 200 235 label "Ok<HttpResponse>"
node Err at -40 307 label "Err<HttpError>"
node Resp at 200 307 label "Response"
Req -> App
App -> Mw
Mw -> Route step "next()"
Route -> Handler "match"
Handler -> Ok
Handler -> Err
Ok -> Resp
Err -> Resp "converted"
```

A Web-standard `Request` enters at the left of the top row, runs down from `toFetch(app)` through middleware, and reaches the handler of the matching route. The handler's `Result`, success to the right or failure below, ends as the `Response` at the bottom right. Middleware receives that `Result` as the return value of `next()`.

## Usage

### Defining routes

Start from `web()` and add routes with `get`, `post`, and the rest. A handler receives a `Context` and returns `Promise<Result<HttpResponse, HttpError>>`. Read a path param as an `Option` with `param("id")`.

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

`toFetch` turns the application into `(request: Request) => Promise<Response>`. When a handler returns `Err`, the error becomes a response with the matching status.

### Trying it with a Request

The result of `toFetch` is an ordinary function, so you can pass it a `Request` without starting a server.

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

### Middleware

`use` adds middleware. Middleware calls the inner layers with `next()` and can inspect or rewrite the `Result` it gets back. `route` mounts another `Web` under a path prefix.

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

## Running a server

The result of `toFetch` works as-is as a `fetch` handler on Cloudflare Workers or Deno Deploy. On Node.js use `serve` from `plgg-server/node`; on Bun and Deno use `plgg-server/bun` and `plgg-server/deno`. Put `serve({ port: 3000 })` at the end of `pipe(app, toFetch, serve(...))` to listen on that port.

## Main API

| Name | Description |
| --- | --- |
| `web` | Create an empty application |
| `get` / `post` / `put` / `patch` / `del` / `head` / `options` / `on` | Add a route |
| `use` | Add middleware |
| `route` | Mount another `Web` under a path |
| `toFetch` | Turn the application into `(Request) => Promise<Response>` |
| `Context` | The request and state a handler receives |
| `param` / `query` / `header` | Read a value from a `Context` as an `Option` |
| `getState` / `setState` | Pass values between middleware and handlers |
| `Handler` / `Middleware` | Handler and middleware types |
| `requireRole` / `requireScope` / `guardBy` | Authorization guards |
| `issueCsrfToken` / `csrfCookie` / `requireCsrf` | CSRF protection |
| `viewResponse` / `pageResponse` / `htmlDocument` | Serve a `plgg-view` page as HTML |
| `renderToString` | Render a view to an HTML string |
| `serve` (`plgg-server/node`) | Listen on Node.js |

The `plgg-http` types and functions (`jsonResponse`, `notFound`, and so on) are re-exported from this package too.

## Notes

This package is experimental. The public API may change.

## Related

- [plgg-http](/packages/plgg-http/)
- [plgg-fetch](/packages/plgg-fetch/)
- [plgg-auth](/packages/plgg-auth/)
- [plgg-view](/packages/plgg-view/)
