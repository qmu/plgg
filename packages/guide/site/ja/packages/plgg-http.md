# plgg-http

HTTP のリクエスト、レスポンス、ステータスコード、メソッド、エラーを表す型と、それらを組み立てる純粋な関数群です。`plgg-server` と `plgg-fetch` が同じ HTTP の型を共有できるように、独立したパッケージとして切り出されています。`node:http` や `fetch` には依存しないため、サーバーでもブラウザーでも読み込めます。

## インストール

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

中央の `textResponse` や `jsonResponse` は成功時のレスポンスを直接組み立て、左の `notFound` や `badRequest` は失敗を `HttpError` という値で作ってから `httpErrorToResponse` で `HttpResponse` に変換します。サーバー側の `plgg-server` とクライアント側の `plgg-fetch` が、この同じ `HttpResponse` 型を共有します。

## 使い方

### レスポンスを組み立てる

`textResponse`・`jsonResponse`・`redirectResponse` などは、レスポンスをプレーンなデータとして返します。ステータスコードは `statusOf` で作ります。`content-type` ヘッダーは省略すると自動で付与されます。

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

失敗は `HttpError` 型の値として扱います。`notFound` や `badRequest` で生成し、`httpErrorToResponse` でレスポンスに変換します。`notFound$()` などのパターンを使えば `match` でエラーの種類ごとに分岐でき、未処理の種類がないことをコンパイル時に検査できます。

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

クッキーの名前と値は `asCookieName`・`asCookieValue` で検証してから使います。`sessionCookie` は `Path=/; HttpOnly; Secure; SameSite=Lax` を既定にしたクッキーを作ります。`serializeCookie` は `Set-Cookie` ヘッダー文字列を `Result` で返します。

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
| `Method` / `METHODS` / `asMethod` | HTTP メソッドの型とキャスター |
| `HttpStatus` / `statusOf` / `asHttpStatus` | 100〜599 の範囲に制限されたステータスコード |
| `HttpRequest` | HTTP リクエストを表すデータ型 |
| `getHeader` / `getQuery` / `getParam` / `getBytes` | リクエストから各項目を `Option` で取得する関数 |
| `HttpResponse` | `status`・`headers`・`body` からなるレスポンス型 |
| `textResponse` / `htmlResponse` / `jsonResponse` | ボディの形式ごとのレスポンス生成関数 |
| `bytesResponse` / `streamResponse` / `redirectResponse` | バイト列・ストリーム・リダイレクトのレスポンス生成関数 |
| `HttpError` | HTTP エラーを表す `Box` のユニオン型 |
| `notFound` / `badRequest` / `unauthorized` / `forbidden` / `methodNotAllowed` / `unsupported` / `statusError` / `internalError` | 各 HTTP エラーのコンストラクター |
| `notFound$` など | `match` で使うパターン |
| `httpErrorToResponse` | `HttpError` を対応する `HttpResponse` に変換する関数 |
| `cookie` / `sessionCookie` / `withPath` / `withMaxAge` / `withSameSite` など | `Set-Cookie` 属性の組み立て関数 |
| `serializeCookie` / `parseCookies` / `getCookie` / `withSetCookie` | クッキーのシリアライズと読み取り |
| `parseForm` | URL エンコードされたフォームボディの解析 |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

## 関連

- [plgg-server](/packages/plgg-server/)
- [plgg-fetch](/packages/plgg-fetch/)
- [plgg](/packages/plgg/)
