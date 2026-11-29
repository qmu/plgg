# Server and client

| Package | Role |
| --- | --- |
| `plgg-http` | Types for requests, responses, statuses and HTTP errors, shared by server and client. |
| `plgg-server` | Routing, middleware and handlers on the web-standard `Request`/`Response`. |
| `plgg-router` | Pure functions for path patterns and query strings. Works in the browser too. |
| `plgg-fetch` | A typed HTTP client that returns failures as `Result`. |

```sh
npm install plgg plgg-http plgg-server plgg-fetch
```

## Writing a server

An application starts from `web()`, and `get`, `post` and friends add routes. A handler takes a `Context` and returns `Promise<Result<HttpResponse, HttpError>>`.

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

`toFetch` turns the application into `(request: Request) => Promise<Response>`. That shape runs as-is on Cloudflare Workers, Deno and Bun. On Node.js, start it with `serve` from `plgg-server`.

## Calling it

Build a `Request` and pass it in; no server needs to be running.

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

## HTTP errors

`plgg-http` has functions for common errors. When a handler returns an `Err`, `plgg-server` answers with the matching status.

| Function | Status |
| --- | --- |
| `badRequest(message)` | 400 |
| `unauthorized(message)` | 401 |
| `forbidden(message)` | 403 |
| `notFound(message)` | 404 |
| `methodNotAllowed(message)` | 405 |
| `statusError(status, message)` | Any |
| `internalError(message)` | 500 |

Turn domain failures into HTTP errors once, with `mapErr` at the end of the handler.

## The client

`get`, `post` and the rest in `plgg-fetch` return network failures as an `Err` instead of throwing. `decodeJsonBody` validates a response body with a caster.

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

## Next

- [Databases](/packages/sql/)
- [User interfaces](/packages/view/)
