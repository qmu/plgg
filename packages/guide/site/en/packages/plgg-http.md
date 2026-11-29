# plgg-http

Types and pure builders for HTTP requests, responses, statuses, methods, and errors. It sits below `plgg-server` and `plgg-fetch` so both share one HTTP model. It does not depend on `node:http` or `fetch`, so it imports safely on a server or in a browser.

## Install

```sh
npm install plgg plgg-http
```

```plgg-flow
node Builders at -4 80 label "textResponse / jsonResponse"
node Errors at -220 0 label "notFound / badRequest"
node HErr at -220 80 label "HttpError"
node Conv at -220 160 label "httpErrorToResponse"
node Resp at -4 160 label "HttpResponse"
node Server at -4 240 label "plgg-server"
node Fetch at 172 160 label "plgg-fetch"
Builders -> Resp
Errors -> HErr
HErr -> Conv
Conv -> Resp
Resp -> Server
Resp -> Fetch
```

The right column builds a successful response from the top; the left column builds a failure as a value. A failure also ends as an `HttpResponse`, and that one type is returned by `plgg-server` below on the server and received by `plgg-fetch` to the right on the client.

## Usage

### Building responses

`textResponse`, `jsonResponse`, `redirectResponse` and the others return a response as plain data. Build a status with `statusOf`. A `content-type` header is added unless you set one.

```ts
import assert from "node:assert/strict";
import { jsonResponse, redirectResponse, statusOf, textResponse
} from "plgg-http";

const created = jsonResponse(
  { id: "1" },
  statusOf(201),
);
assert.equal(created.status.content, 201);
assert.equal(created.body, '{"id":"1"}');
assert.ok("content-type" in created.headers);

const hello = textResponse("hello");
assert.equal(hello.status.content, 200);

const moved = redirectResponse("/login");
assert.equal(moved.status.content, 302);
assert.equal(moved.headers["location"], "/login");
```

### HTTP errors as values

A failure is an `HttpError` value. Create one with `notFound`, `badRequest` and so on, and turn it into a response with `httpErrorToResponse`. Matchers such as `notFound$()` let you branch on the kind with `match`, which checks at the type level that every kind is handled.

```ts
import assert from "node:assert/strict";
import { match } from "plgg";
import { badRequest, badRequest$, forbidden$, httpErrorToResponse,
  internalError$, methodNotAllowed$, notFound, notFound$, statusError$,
  unauthorized$, unsupported$, type HttpError } from "plgg-http";

const describe = (e: HttpError): string =>
  match(e)(
    [notFound$(), () => "missing"],
    [badRequest$(), () => "invalid"],
    [unauthorized$(), () => "login"],
    [forbidden$(), () => "denied"],
    [methodNotAllowed$(), () => "method"],
    [unsupported$(), () => "unsupported"],
    [statusError$(), () => "status"],
    [internalError$(), () => "bug"],
  );

assert.equal(describe(notFound("no todo")), "missing");
assert.equal(describe(badRequest("bad")), "invalid");

const res = httpErrorToResponse(notFound("no todo"));
assert.equal(res.status.content, 404);
```

### Cookies

Validate a cookie name and value with `asCookieName` and `asCookieValue` first. `sessionCookie` starts from `Path=/; HttpOnly; Secure; SameSite=Lax`. `serializeCookie` returns the `Set-Cookie` header string as a `Result`.

```ts
import assert from "node:assert/strict";
import { chainResult, isOk, pipe } from "plgg";
import { asCookieName, asCookieValue, parseCookies, serializeCookie,
  sessionCookie, type CookieName, type CookieValue } from "plgg-http";

const header = pipe(
  asCookieName("sid"),
  chainResult((name: CookieName) =>
    pipe(
      asCookieValue("abc123"),
      chainResult((value: CookieValue) =>
        serializeCookie(sessionCookie(name, value)),
      ),
    ),
  ),
);
assert.ok(isOk(header));
assert.match(header.content, /^sid=abc123;/);
assert.match(header.content, /HttpOnly/);

assert.deepEqual(parseCookies("a=1; b=2"), {
  a: "1",
  b: "2",
});
```

## Main API

| Name | Description |
| --- | --- |
| `Method` / `METHODS` / `asMethod` | HTTP method type and validation |
| `HttpStatus` / `statusOf` / `asHttpStatus` | A status code limited to 100–599 |
| `HttpRequest` | A request as data |
| `getHeader` / `getQuery` / `getParam` / `getBytes` | Read values from a request as `Option` |
| `HttpResponse` | A response: `status`, `headers`, `body` |
| `textResponse` / `htmlResponse` / `jsonResponse` | Responses by body kind |
| `bytesResponse` / `streamResponse` / `redirectResponse` | Byte, stream, and redirect responses |
| `HttpError` | A `Box` union of HTTP failures |
| `notFound` / `badRequest` / `unauthorized` / `forbidden` / `methodNotAllowed` / `unsupported` / `statusError` / `internalError` | Error constructors |
| `notFound$` and friends | Matchers for `match` |
| `httpErrorToResponse` | Turn an error into its response |
| `cookie` / `sessionCookie` / `withPath` / `withMaxAge` / `withSameSite` and friends | Build a `Set-Cookie` |
| `serializeCookie` / `parseCookies` / `getCookie` / `withSetCookie` | Write and read cookies |
| `parseForm` | Parse a form body |

## Notes

This package is experimental. The public API may change.

## Related

- [plgg-server](/packages/plgg-server/)
- [plgg-fetch](/packages/plgg-fetch/)
- [plgg](/packages/plgg/)
