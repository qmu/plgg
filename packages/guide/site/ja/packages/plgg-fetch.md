# plgg-fetch

型付きの HTTP クライアントです。通信エラーは例外ではなく `Err` で返り、レスポンスは `plgg-http` の `HttpResponse` として受け取ります。レスポンスボディはキャスターで検証してから利用します。`plgg-server` と同じ HTTP の型モデルを共有しています。

## インストール

```sh
npm install plgg plgg-http plgg-fetch
```

```plgg-flow
node Auth at -184 -16 label "bearerAuth / sigv4Auth"
node Opts at -184 72 label "RequestOptions"
node Url at 0 0 label "URL"
node Call at 0 72 label "get / post"
node Fetch at 0 144 label "globalThis.fetch"
node Ok at 0 244 label "Ok<HttpResponse>"
node Err at 216 144 label "Err（通信エラー）"
node Decode at 0 316 label "decodeJsonBody(caster)"
node Typed at 224 316 label "検証済みの値"
Auth -> Opts "headers"
Opts -> Call
Url -> Call
Call -> Fetch step
Fetch -> Ok "404 なども Ok"
Fetch -> Err
Ok -> Decode step
Decode -> Typed
```

中央の列で URL とオプションを `get` / `post` に渡し、`globalThis.fetch` を呼び出します。`Err`（`ClientError`）になるのはネットワーク切断やタイムアウトなど通信そのものが失敗したときだけで、404 や 500 などの HTTP レスポンスは `Ok<HttpResponse>` として返ります。ボディは `decodeJsonBody` にキャスターを渡して検証します。

## 使い方

### GET してレスポンスボディを検証する

`get` は `Promise<Result<HttpResponse, ClientError>>` を返します。`Err` になるのは通信層の失敗だけで、404 や 500 も `Ok` の `HttpResponse` として届きます。`decodeJsonBody` はボディを JSON として解析し、続けてキャスターで型を検証します。

次の例では、`globalThis.fetch` をインメモリの関数に差し替えてネットワークなしで実行しています。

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

### POST と認証ヘッダー

`post` などの関数は、URL とオプションオブジェクトをまとめて受け取ります。リクエストボディは文字列として渡すため、オブジェクトを送るときは先に `encodeJson`（戻り値は `Result`）で文字列に変換します。`bearerAuth` は `authorization` ヘッダーの辞書を返します。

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

## 主な API

| 名前 | 説明 |
| --- | --- |
| `request` | メソッド・URL・オプションを指定する基本リクエスト関数 |
| `get` / `post` / `put` / `patch` / `del` | HTTP メソッドごとのリクエスト関数 |
| `RequestOptions` | `headers`・`query`・`body`・`timeoutMs`・`readAs`・`multipart` の指定 |
| `decodeJsonBody` | ボディを JSON としてデコードし、キャスターで検証 |
| `readText` / `readBytes` / `readStream` | ボディを文字列・バイト列・ストリームとして取得 |
| `ClientError` / `NetworkError` / `RedirectError` | クライアント通信エラーの型 |
| `isNetworkError` / `networkError$` など | エラーの型ガードと `match` 用のパターン |
| `bearerAuth` / `versionedAuth` | 認証ヘッダーの辞書を生成 |
| `sigv4Auth` / `sigv4Sign` | AWS Signature V4 署名 |
| `gcpAccessToken` / `gcpBearerAuth` | GCP サービスアカウントのアクセストークン取得 |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。`request` や `get` / `post` はデータラストの関数ではなく、引数を一度に受け取ります。

## 関連

- [plgg-http](/packages/plgg-http/)
- [plgg-server](/packages/plgg-server/)
- [plgg](/packages/plgg/)
