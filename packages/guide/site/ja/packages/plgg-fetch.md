# plgg-fetch

型付きの HTTP クライアントです。ネットワークの失敗は例外ではなく `Err` で返り、レスポンスは `plgg-http` の `HttpResponse` として受け取ります。本文はキャスターで検証してから使います。`plgg-server` と同じ HTTP の型を共有します。

## インストール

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
node Typed at -130 360 label "検証済みの値"
Auth -> Opts "headers"
Opts -> Call
Url -> Call
Call -> Fetch step
Fetch -> Ok "404 も Ok"
Fetch -> Err "通信の失敗"
Ok -> Decode step
Decode -> Typed
```

呼び出しは `globalThis.fetch` を一度通り、二つに分かれます。下の `Err` は通信そのものの失敗だけで、404 や 500 は左の `Ok` に入ります。本文はキャスターを通してから使います。

## 使い方

### GET して本文を検証する

`get` は `Promise<Result<HttpResponse, ClientError>>` を返します。`Err` になるのは通信そのものが失敗したときだけで、404 や 500 も `Ok` の `HttpResponse` として届きます。`decodeJsonBody` は本文を JSON として読み、キャスターで形を確かめます。

次の例では、`globalThis.fetch` を手元の関数に差し替えて、ネットワークを使わずに動かしています。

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

### POST とヘッダー

`post` などは、URL とオプションを一度に受け取ります。本文は文字列なので、`encodeJson` で JSON にしてから渡します。`encodeJson` も `Result` を返します。`bearerAuth` は `authorization` ヘッダーの辞書を作ります。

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
| `request` | メソッド、URL、オプションを受け取る基本の呼び出し |
| `get` / `post` / `put` / `patch` / `del` | メソッドごとの呼び出し |
| `RequestOptions` | `headers`・`query`・`body`・`timeoutMs`・`readAs`・`multipart` |
| `decodeJsonBody` | 本文を JSON として読み、キャスターで検証する |
| `readText` / `readBytes` / `readStream` | 本文を文字列、バイト列、ストリームとして読む |
| `ClientError` / `NetworkError` / `RedirectError` | クライアントの失敗 |
| `isNetworkError` / `networkError$` など | 失敗の判定とマッチャー |
| `bearerAuth` / `versionedAuth` | 認証ヘッダーの辞書を作る |
| `sigv4Auth` / `sigv4Sign` | AWS Signature V4 の署名 |
| `gcpAccessToken` / `gcpBearerAuth` | GCP サービスアカウントのアクセストークン |

## 注意

実験的なパッケージです。公開 API は変わることがあります。`request` は `pipe` の一段ではなく、引数をすべて一度に渡す関数です。

## 関連

- [plgg-http](/packages/plgg-http/)
- [plgg-server](/packages/plgg-server/)
- [plgg](/packages/plgg/)
