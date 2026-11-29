# plgg-auth

A toolkit for an OpenID Connect provider (OP) and the JOSE pieces it needs (JWK, JWS, JWT). It has no third-party dependencies and uses only WebCrypto (`crypto.subtle`), so it runs wherever `plgg-server` runs. It also covers password hashing, roles, invites, and relying-party (RP) login.

## Install

```sh
npm install plgg plgg-http plgg-server plgg-auth
```

```plgg-flow
node Begin at -180 0 label "beginLogin PKCE S256"
node Authz at -180 72 label "/authorize"
node Login at -180 188 label "login verifyPassword"
node Complete at -180 260 label "completeAuthorization"
node Finish at -180 360 label "completeLogin (RP)"
node Store at 28 260 label "AuthStore"
node Token at 28 360 label "/token"
node Jwt at 204 360 label "ID token RS256"
node Validate at 204 260 label "validateJwt"
node Jwks at 204 188 label "/jwks.json"
Begin -> Authz
Authz -> Login step "no session"
Login -> Complete
Complete -> Store
Complete -> Finish step "auth code"
Finish -> Token
Store -> Token
Token -> Jwt
Jwt -> Validate
Jwks -> Validate
```

The figure follows the authorization code flow down the left column, then to the right. The login in the left column (the login screen and the password check) belongs to the application; `mountOidc` and the RP functions handle the rest. The ID token is checked against the public keys at `/jwks.json` at the top right.

## Usage

### Hashing a password

`hashPassword` derives a PBKDF2-SHA256 hash and returns a string that carries the salt and iteration count. `verifyPassword` re-derives under the same parameters and compares in constant time. Both return a `Result`.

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

### Signing and validating a JWT

`generateRsaKey` creates an RS256 key pair. Sign with `encodeJwt`, then check the signature and `iss`, `aud`, and `exp` with `validateJwt`. The clock is passed in, so expiry is reproducible in tests.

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

### Mounting the OIDC provider

`mountOidc(config)` is a `Web => Web` function. It adds `/.well-known/openid-configuration`, `/jwks.json`, `/authorize`, `/token`, and `/userinfo` to a `plgg-server` application. It supports only the authorization-code flow with S256 PKCE; implicit flows and `plain` are not supported.

Storage is an `AuthStore` capability record that the application supplies; `sqlStore(db)` implements it on `plgg-sql`. The login page and password check stay in the application. When `/authorize` finds no session, it redirects to the application's login route. Once the user is authenticated there, call `completeAuthorization(...)` and return `sessionRedirect(...)`.

## Main API

| Name | Description |
| --- | --- |
| `encodeBase64Url` / `decodeBase64Url` | Unpadded base64url |
| `generateRsaKey` | Create an RS256 key pair (`kid` is the RFC 7638 thumbprint) |
| `jwks` / `findJwk` / `jwksJson` | Build, search, and serialize a JWK set |
| `signJws` / `verifyJws` / `verifyJwsWith` | RS256 compact JWS |
| `encodeJwt` / `decodeJwt` / `validateJwt` | Sign, decode without verifying, and validate a JWT |
| `asJwtClaims` / `JwtClaims` | Claim validation and type |
| `mountOidc` | Add the OIDC endpoints to an application |
| `completeAuthorization` / `sessionRedirect` | Finish login and redirect with the session cookie |
| `AuthStore` / `sqlStore` | The storage type and its `plgg-sql` implementation |
| `rotateSigningKey` / `retireKeys` | Rotate and retire signing keys |
| `OidcError` | A failure carrying the RFC 6749 error code and HTTP status |
| `hashPassword` / `verifyPassword` | PBKDF2 password hashing |
| `authenticate` / `grantRole` / `revokeRole` / `createInvite` / `redeemInvite` | Accounts, roles, and invites |
| `beginLogin` / `completeLogin` | Start and finish login on the RP side |

## Notes

Signing is RS256 only; `alg: none` and algorithm downgrades are rejected. Refresh tokens rotate on every use, and presenting a used token again revokes its whole family. A custom `AuthStore` must implement `rotateRefreshToken` as one atomic operation. The SQL store's tests use `node:sqlite` (Node.js 22.6 or later).

## Related

- [plgg-server](/packages/plgg-server/)
- [plgg-http](/packages/plgg-http/)
- [plgg-fetch](/packages/plgg-fetch/)
- [plgg-sql](/packages/plgg-sql/)
