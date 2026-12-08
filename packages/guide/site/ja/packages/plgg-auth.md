# plgg-auth

OpenID Connect プロバイダー（OP）と、それに必要な JOSE（JWK・JWS・JWT）を実装した認証ツールキットです。外部ライブラリには依存せず標準の WebCrypto（`crypto.subtle`）だけを使うため、`plgg-server` が動作するすべてのランタイムで動きます。パスワードハッシュ、ロール管理、招待トークン、リライングパーティー（RP）側のログイン処理も含まれています。

## インストール

```sh
npm install plgg plgg-http plgg-server plgg-auth
```

```plgg-flow
node Begin at -180 0 label "beginLogin (PKCE S256)"
node Authz at -180 72 label "/authorize"
node Login at -180 188 label "ログイン verifyPassword"
node Complete at -180 260 label "completeAuthorization"
node Finish at -180 360 label "completeLogin (RP)"
node Store at 28 260 label "AuthStore"
node Token at 28 360 label "/token"
node Jwt at 204 360 label "ID トークン (RS256)"
node Validate at 204 260 label "validateJwt"
node Jwks at 204 188 label "/jwks.json"
Begin -> Authz
Authz -> Login step "未ログイン"
Login -> Complete
Complete -> Store
Complete -> Finish step "認可コード"
Finish -> Token
Store -> Token
Token -> Jwt
Jwt -> Validate
Jwks -> Validate
```

PKCE（S256）を用いた認可コードフローの流れです。RP 側の `beginLogin` から `/authorize` へ進み、未ログインならアプリケーション側のログイン画面で本人確認を行ったうえで `completeAuthorization` が認可コードを発行します。RP 側の `completeLogin` は `/token` で認可コードを交換して RS256 署名の ID トークンを受け取り、`/jwks.json` の公開鍵を使って `validateJwt` で検証します。

## 使い方

### パスワードをハッシュ化する

`hashPassword` は PBKDF2-SHA256 でハッシュを生成し、ソルトと反復回数を含む文字列を返します。`verifyPassword` は同じ条件で再計算し、定数時間で比較します。どちらも `Result` を返します。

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

`generateRsaKey` は RS256 の鍵ペアを生成します。`encodeJwt` で署名し、`validateJwt` で署名および `iss`・`aud`・`exp` クレームを検証します。現在時刻（`clock`）は引数として外部から渡すため、有効期限切れのテストも決定的に記述できます。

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

### OIDC プロバイダーをマウントする

`mountOidc(config)` は `Web => Web` の変換関数です。`plgg-server` のアプリケーションに `/.well-known/openid-configuration`、`/jwks.json`、`/authorize`、`/token`、`/userinfo` を追加します。S256 PKCE 必須の認可コードフローのみに対応し、implicit フローや `plain` PKCE は受け付けません。

永続化層は `AuthStore` インターフェース（関数群のレコード）としてアプリケーション側から渡します。`plgg-sql` ベースの既定実装として `sqlStore(db)` が用意されています。ログイン画面とパスワード照合はアプリケーション側に置き、`/authorize` で有効なセッションが見つからない場合は設定したログインルートへリダイレクトされます。本人確認が完了したら `completeAuthorization(...)` を呼び出し、`sessionRedirect(...)` でセッションクッキー付きのリダイレクトを返します。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `encodeBase64Url` / `decodeBase64Url` | パディングなし base64url のエンコードとデコード |
| `generateRsaKey` | RS256 鍵ペアの生成（`kid` は RFC 7638 サムプリント） |
| `jwks` / `findJwk` / `jwksJson` | JWK セットの作成・検索・JSON 出力 |
| `signJws` / `verifyJws` / `verifyJwsWith` | RS256 コンパクト JWS の署名と検証 |
| `encodeJwt` / `decodeJwt` / `validateJwt` | JWT の署名・未検証デコード・クレーム検証 |
| `asJwtClaims` / `JwtClaims` | JWT クレームのキャスターと型 |
| `mountOidc` | OIDC エンドポイント一式を `Web` に追加 |
| `completeAuthorization` / `sessionRedirect` | 認可の完了処理とセッションクッキー付きリダイレクト |
| `AuthStore` / `sqlStore` | 永続化インターフェースと `plgg-sql` による実装 |
| `rotateSigningKey` / `retireKeys` | 署名鍵のローテーションと失効 |
| `OidcError` | RFC 6749 のエラーコードと HTTP ステータスを持つエラー型 |
| `hashPassword` / `verifyPassword` | PBKDF2-SHA256 によるパスワードハッシュと照合 |
| `authenticate` / `grantRole` / `revokeRole` / `createInvite` / `redeemInvite` | アカウント認証・ロール付与／剥奪・招待管理 |
| `beginLogin` / `completeLogin` | RP 側のログイン開始とトークン交換 |

## 注意

署名アルゴリズムは RS256 のみです。`alg: none` やアルゴリズムのダウングレードは拒否されます。リフレッシュトークンは使用のたびにローテーションされ、使用済みトークンの再利用を検知するとそのトークン系列全体を失効させます。独自の `AuthStore` を実装する場合は、`rotateRefreshToken` をアトミックな単一操作として実装してください。

## 関連

- [plgg-server](/packages/plgg-server/)
- [plgg-http](/packages/plgg-http/)
- [plgg-fetch](/packages/plgg-fetch/)
- [plgg-sql](/packages/plgg-sql/)
