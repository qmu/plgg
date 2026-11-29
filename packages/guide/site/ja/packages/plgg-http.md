# plgg-http

HTTP のリクエスト、レスポンス、ステータス、メソッド、エラーを表す型と、それを組み立てる純粋な関数です。`plgg-server` と `plgg-fetch` が同じ型を共有するために、この層に置かれています。`node:http` や `fetch` には依存しないので、サーバーでもブラウザーでも読み込めます。

## インストール

```sh
npm install plgg plgg-http
```

```plgg-flow
node Builders at 120 0 label "textResponse / jsonResponse"
node Errors at -170 0 label "notFound / badRequest"
node HErr at -170 100 label "HttpError"
node Conv at -170 200 label "httpErrorToResponse"
node Resp at 120 200 label "HttpResponse"
node Server at 20 300 label "plgg-server"
node Fetch at 220 300 label "plgg-fetch"
Builders -> Resp
Errors -> HErr
HErr -> Conv
Conv -> Resp
Resp -> Server "返す"
Resp -> Fetch "受け取る"
```

右の列は成功のレスポンス、左の列は失敗を値として作る道です。失敗も最後は `HttpResponse` になり、その同じ型をサーバー側の `plgg-server` とクライアント側の `plgg-fetch` が使います。

## 使い方

### レスポンスを組み立てる

`textResponse`・`jsonResponse`・`redirectResponse` などは、ただのデータとしてレスポンスを返します。ステータスは `statusOf` で作ります。`content-type` は、指定がなければ自動で付きます。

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

### HTTP エラーを値として扱う

失敗は `HttpError` という値です。`notFound` や `badRequest` で作り、`httpErrorToResponse` でレスポンスに変えます。`notFound$()` などのマッチャーを使えば、`match` で種類ごとに分岐できます。`match` はすべての種類を扱っているかを型で確かめます。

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

### クッキー

クッキーの名前と値は、`asCookieName`・`asCookieValue` で検証してから使います。`sessionCookie` は `Path=/; HttpOnly; Secure; SameSite=Lax` を既定にしたクッキーです。`serializeCookie` は `Set-Cookie` ヘッダーの文字列を `Result` で返します。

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

## 主な API

| 名前 | 説明 |
| --- | --- |
| `Method` / `METHODS` / `asMethod` | HTTP メソッドの型と検証 |
| `HttpStatus` / `statusOf` / `asHttpStatus` | 100〜599 に限ったステータスコード |
| `HttpRequest` | リクエストを表すデータ |
| `getHeader` / `getQuery` / `getParam` / `getBytes` | リクエストから値を `Option` で取り出す |
| `HttpResponse` | `status`・`headers`・`body` からなるレスポンス |
| `textResponse` / `htmlResponse` / `jsonResponse` | 本文の種類ごとのレスポンス |
| `bytesResponse` / `streamResponse` / `redirectResponse` | バイト列、ストリーム、リダイレクトのレスポンス |
| `HttpError` | HTTP の失敗を表す `Box` の合併型 |
| `notFound` / `badRequest` / `unauthorized` / `forbidden` / `methodNotAllowed` / `unsupported` / `statusError` / `internalError` | エラーを作る関数 |
| `notFound$` など | `match` 用のマッチャー |
| `httpErrorToResponse` | エラーを対応するレスポンスに変える |
| `cookie` / `sessionCookie` / `withPath` / `withMaxAge` / `withSameSite` など | `Set-Cookie` の組み立て |
| `serializeCookie` / `parseCookies` / `getCookie` / `withSetCookie` | クッキーの書き出しと読み取り |
| `parseForm` | フォームの本文を読み取る |

## 注意

実験的なパッケージです。公開 API は変わることがあります。

## 関連

- [plgg-server](/packages/plgg-server/)
- [plgg-fetch](/packages/plgg-fetch/)
- [plgg](/packages/plgg/)
