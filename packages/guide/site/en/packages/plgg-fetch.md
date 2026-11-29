# plgg-fetch

A typed HTTP client. Network failures come back as `Err` instead of exceptions, and responses arrive as a `plgg-http` `HttpResponse`. You validate the body with a caster before using it. It shares the HTTP model with `plgg-server`.

## Install

```sh
npm install plgg plgg-http plgg-fetch
```

```plgg-flow
node Auth at -170 0 label "bearerAuth / sigv4Auth"
node Opts at -170 90 label "RequestOptions"
node Url at 170 0 label "URL"
node Call at 170 90 label "get / post"
node Fetch at 170 180 label "globalThis.fetch"
node Ok at -130 180 label "Ok<HttpResponse>"
node Err at 170 360 label "Err<ClientError>"
node Decode at -130 270 label "decodeJsonBody(caster)"
node Typed at -130 360 label "validated value"
Auth -> Opts "headers"
Opts -> Call
Url -> Call
Call -> Fetch step
Fetch -> Ok "404 too"
Fetch -> Err "transport fails"
Ok -> Decode step
Decode -> Typed
```

A call goes through `globalThis.fetch` once and splits in two. The lower `Err` is only a transport failure; a 404 or 500 goes to the `Ok` on the left. The body is used only after a caster checks it.

## Usage

### GET and validate the body

`get` returns `Promise<Result<HttpResponse, ClientError>>`. It is `Err` only when the transport itself fails; a 404 or 500 still arrives as an `Ok` `HttpResponse`. `decodeJsonBody` reads the body as JSON and checks its shape with a caster.

The example replaces `globalThis.fetch` with a local function so it runs without a network.

```ts
import assert from "node:assert/strict";
import { asObj, asSoftStr, cast, forProp, isErr, isOk } from "plgg";
import { decodeJsonBody, get } from "plgg-fetch";

globalThis.fetch = async (input, init) =>
  new Request(input, init).url.endsWith("/users/7")
    ? Response.json({ name: "Grace" })
    : new Response("not found", { status: 404 });

const asUser = (v: unknown) =>
  cast(v, asObj, forProp("name", asSoftStr));

const res = await get("http://api.test/users/7");
assert.ok(isOk(res));
assert.equal(res.content.status.content, 200);
const user = decodeJsonBody(asUser)(res.content);
assert.ok(isOk(user));
assert.equal(user.content.name, "Grace");

const missing = await get("http://api.test/users/9");
assert.ok(isOk(missing));
assert.equal(missing.content.status.content, 404);
assert.ok(isErr(decodeJsonBody(asUser)(missing.content)));
```

### POST and headers

`post` and the others take the URL and all options at once. The body is a string, so encode it with `encodeJson` first; `encodeJson` also returns a `Result`. `bearerAuth` builds an `authorization` header dictionary.

```ts
import assert from "node:assert/strict";
import { encodeJson, isOk } from "plgg";
import { bearerAuth, post, readText } from "plgg-fetch";

globalThis.fetch = async (input, init) => {
  const req = new Request(input, init);
  return new Response(
    `${req.method} ${req.headers.get("authorization")} ${await req.text()}`,
  );
};

const body = encodeJson({ name: "Grace" });
assert.ok(isOk(body));

const res = await post("http://api.test/users", {
  body: body.content,
  headers: {
    "content-type": "application/json",
    ...bearerAuth("token-1"),
  },
});
assert.ok(isOk(res));
const text = readText(res.content);
assert.ok(isOk(text));
assert.equal(
  text.content,
  'POST Bearer token-1 {"name":"Grace"}',
);
```

## Main API

| Name | Description |
| --- | --- |
| `request` | The core call: method, URL, options |
| `get` / `post` / `put` / `patch` / `del` | Per-method calls |
| `RequestOptions` | `headers`, `query`, `body`, `timeoutMs`, `readAs`, `multipart` |
| `decodeJsonBody` | Read the body as JSON and validate it with a caster |
| `readText` / `readBytes` / `readStream` | Read the body as text, bytes, or a stream |
| `ClientError` / `NetworkError` / `RedirectError` | Client failures |
| `isNetworkError` / `networkError$` and friends | Failure guards and matchers |
| `bearerAuth` / `versionedAuth` | Build auth header dictionaries |
| `sigv4Auth` / `sigv4Sign` | AWS Signature V4 signing |
| `gcpAccessToken` / `gcpBearerAuth` | GCP service-account access tokens |

## Notes

This package is experimental. The public API may change. `request` is not a `pipe` step; it takes all its arguments at once.

## Related

- [plgg-http](/packages/plgg-http/)
- [plgg-server](/packages/plgg-server/)
- [plgg](/packages/plgg/)
