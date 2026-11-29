# plgg-auth

OpenID Connect のプロバイダー（OP）と、それに必要な JOSE（JWK、JWS、JWT）を実装したツールキットです。ほかのライブラリーには依存せず、WebCrypto（`crypto.subtle`）だけを使います。`plgg-server` が動く環境ならどこでも動きます。パスワードのハッシュ、ロール、招待、リライングパーティー（RP）側のログインも含みます。

## インストール

```sh
npm install plgg plgg-http plgg-server plgg-auth
```

```plgg-flow
node Begin at -210 0 label "beginLogin (RP)"
node Authz at -40 0 label "/authorize"
node Login at -200 100 label "アプリのログイン"
node Complete at 30 100 label "completeAuthorization"
node Store at 220 100 label "AuthStore"
node Finish at -180 200 label "completeLogin (RP)"
node Token at 10 200 label "/token"
node Jwt at 170 200 label "ID トークン RS256"
node Jwks at -20 300 label "/jwks.json"
node Validate at 170 300 label "validateJwt"
Begin -> Authz "PKCE S256"
Authz -> Login step "セッション無し"
Login -> Complete "verifyPassword"
Complete -> Store "保存"
Complete -> Finish step "認可コード"
Finish -> Token
Store -> Token
Token -> Jwt
Jwt -> Validate
Jwks -> Validate
```

認可コードフローを上の段から順に、各段を左から右へたどった図です。二段目の左（ログイン画面とパスワードの確認）はアプリケーションが持ち、ほかは `mountOidc` と RP 側の関数が受け持ちます。トークンは `/jwks.json` の公開鍵で検証します。

## 使い方

### パスワードをハッシュする

`hashPassword` は PBKDF2-SHA256 でハッシュを作り、ソルトと反復回数を含む文字列を返します。`verifyPassword` は同じ条件で計算し直し、一定時間で比較します。どちらも `Result` を返します。

```ts
import assert from "node:assert/strict";
import { isOk } from "plgg";
import { hashPassword, verifyPassword } from "plgg-auth";

const hash = await hashPassword("correct horse");
assert.ok(isOk(hash));

const good = await verifyPassword("correct horse", hash.content);
assert.ok(isOk(good));
assert.equal(good.content, true);

const bad = await verifyPassword("wrong", hash.content);
assert.ok(isOk(bad));
assert.equal(bad.content, false);
```

### JWT に署名して検証する

`generateRsaKey` は RS256 の鍵の組を作ります。`encodeJwt` で署名し、`validateJwt` で署名と `iss`・`aud`・`exp` を確かめます。時計は外から渡すので、期限切れの判定もテストで再現できます。

```ts
import assert from "node:assert/strict";
import { isErr, isOk, none } from "plgg";
import { asJwtClaims, encodeJwt, generateRsaKey, jwks, validateJwt
} from "plgg-auth";
import { asStr } from "plgg";

const pair = await generateRsaKey();
assert.ok(isOk(pair));

const now = Math.floor(Date.now() / 1000);
const claims = asJwtClaims({
  iss: "https://id.example",
  sub: "user-1",
  aud: "my-app",
  iat: now,
  exp: now + 300,
});
assert.ok(isOk(claims));

const token = await encodeJwt(pair.content.privateKey)(
  claims.content,
);
assert.ok(isOk(token));

const issuer = asStr("https://id.example");
const audience = asStr("my-app");
assert.ok(isOk(issuer) && isOk(audience));

const validate = (clock: Date) =>
  validateJwt({
    jwks: jwks([pair.content.publicKey]),
    issuer: issuer.content,
    audience: audience.content,
    clock,
    leewaySeconds: 0,
    nonce: none(),
  })(token.content);

const valid = await validate(new Date());
assert.ok(isOk(valid));
assert.equal(valid.content.sub.content, "user-1");

const later = new Date((now + 600) * 1000);
assert.ok(isErr(await validate(later)));
```

### OIDC プロバイダーを取り付ける

`mountOidc(config)` は `Web => Web` の関数です。`plgg-server` のアプリケーションに `/.well-known/openid-configuration`、`/jwks.json`、`/authorize`、`/token`、`/userinfo` を加えます。認可コードフローと S256 の PKCE だけを扱い、implicit や `plain` は扱いません。

保存先は `AuthStore` という能力の組で、アプリケーションが渡します。`plgg-sql` の上で動く `sqlStore(db)` が用意されています。ログイン画面とパスワードの確認はアプリケーション側に置きます。`/authorize` がセッションを見つけられないと、アプリケーションのログインのルートへリダイレクトします。そこで本人を確かめたら `completeAuthorization(...)` を呼び、`sessionRedirect(...)` を返します。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `encodeBase64Url` / `decodeBase64Url` | パディングなしの base64url |
| `generateRsaKey` | RS256 の鍵の組を作る（`kid` は RFC 7638 のサムプリント） |
| `jwks` / `findJwk` / `jwksJson` | JWK セットの作成、検索、JSON 化 |
| `signJws` / `verifyJws` / `verifyJwsWith` | RS256 のコンパクト JWS |
| `encodeJwt` / `decodeJwt` / `validateJwt` | JWT の署名、未検証のデコード、検証 |
| `asJwtClaims` / `JwtClaims` | クレームの検証と型 |
| `mountOidc` | OIDC のエンドポイントをアプリケーションに加える |
| `completeAuthorization` / `sessionRedirect` | ログインの完了と、セッションクッキー付きのリダイレクト |
| `AuthStore` / `sqlStore` | 保存先の型と、`plgg-sql` による実装 |
| `rotateSigningKey` / `retireKeys` | 署名鍵の入れ替えと廃棄 |
| `OidcError` | RFC 6749 のエラーコードと HTTP ステータスを持つ失敗 |
| `hashPassword` / `verifyPassword` | PBKDF2 のパスワードハッシュ |
| `authenticate` / `grantRole` / `revokeRole` / `createInvite` / `redeemInvite` | アカウント、ロール、招待 |
| `beginLogin` / `completeLogin` | RP 側のログインの開始と完了 |

## 注意

署名は RS256 だけです。`alg: none` やアルゴリズムの格下げは受け付けません。リフレッシュトークンは使うたびに入れ替わり、使用済みのトークンが再び提示されると、その系列全体を失効させます。独自の `AuthStore` を書くときは、`rotateRefreshToken` を一つの不可分な操作として実装してください。SQL の保存先のテストには Node.js 22.6 以上の `node:sqlite` を使います。

## 関連

- [plgg-server](/packages/plgg-server/)
- [plgg-http](/packages/plgg-http/)
- [plgg-fetch](/packages/plgg-fetch/)
- [plgg-sql](/packages/plgg-sql/)
