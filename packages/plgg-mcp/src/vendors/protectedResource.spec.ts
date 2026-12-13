import {
  all,
  check,
  test,
  toBe,
  toEqual,
} from "plgg-test";
import { err, isErr, none, some } from "plgg";
import {
  defineServer,
  parseWwwAuthenticate,
} from "plgg-mcp/index";
import {
  protectedResourceChallenge,
  protectedResourceMetadata,
  toMcpFetch,
} from "plgg-mcp/entrypoints/web";

test("WWW-Authenticate parses multiple challenges, escaped quotes, commas and token68", () => {
  const parsed = parseWwwAuthenticate(
    'Bearer Realm="tools, reads", resource_metadata="https://example.test/.well-known/oauth-protected-resource/mcp", error=invalid_token, Basic realm="read \\"network\\"", Negotiate abCd+/==',
  );
  const invalid = [
    'Bearer realm="x", REALM=y',
    'Bearer scope="unterminated',
    'Bearer realm="x" scope="y"',
    'Bearer realm="x\r\ny"',
  ];
  return all([
    check(
      isErr(parsed) ? [] : parsed.content,
      toEqual([
        {
          scheme: "bearer",
          token68: none(),
          params: {
            realm: "tools, reads",
            resource_metadata:
              "https://example.test/.well-known/oauth-protected-resource/mcp",
            error: "invalid_token",
          },
        },
        {
          scheme: "basic",
          token68: none(),
          params: { realm: 'read "network"' },
        },
        {
          scheme: "negotiate",
          token68: some("abCd+/=="),
          params: {},
        },
      ]),
    ),
    check(
      invalid.every((value) =>
        isErr(parseWwwAuthenticate(value)),
      ),
      toBe(true),
    ),
    // A bare base64-like credential including trailing padding is token68.
    check(
      isErr(
        parseWwwAuthenticate("Scheme padded="),
      ),
      toBe(false),
    ),
  ]);
});

test("RFC 9728 publishes a configured path-specific resource before MCP auth", async () => {
  const resource =
    "https://example.test/mcp/v1?tenant=1";
  const metadata = protectedResourceMetadata({
    resource,
    authorizationServers: [
      "https://auth.example.test/tenant",
    ],
    scopesSupported: ["tools.read"],
    bearerMethodsSupported: ["header"],
  });
  if (isErr(metadata))
    return check(false, toBe(true));
  let authCalls = 0;
  const handler = toMcpFetch(
    defineServer({
      name: "metadata",
      version: "1",
    }),
    {
      protectedResource: metadata.content,
      authenticate: () => {
        authCalls++;
        return err({
          status: 401,
          headers: {
            "WWW-Authenticate":
              protectedResourceChallenge(
                metadata.content,
              ),
          },
        });
      },
    },
  );
  const document = await handler(
    new Request(metadata.content.url),
  );
  const noDocument = await handler(
    new Request(
      "https://example.test/.well-known/oauth-protected-resource/mcp/v1",
    ),
  );
  const post = await handler(
    new Request(resource, { method: "POST" }),
  );
  const originOnly = protectedResourceMetadata({
    resource: "https://example.test/",
  });
  const refused = [
    "http://example.test/mcp",
    "https://user:pass@example.test/mcp",
    "https://example.test/mcp#x",
  ];
  return all([
    check(
      metadata.content.url,
      toBe(
        "https://example.test/.well-known/oauth-protected-resource/mcp/v1?tenant=1",
      ),
    ),
    check(document.status, toBe(200)),
    check(
      document.headers.get("Content-Type"),
      toBe("application/json"),
    ),
    check(
      await document.text(),
      toBe(
        JSON.stringify({
          resource,
          authorization_servers: [
            "https://auth.example.test/tenant",
          ],
          scopes_supported: ["tools.read"],
          bearer_methods_supported: ["header"],
        }),
      ),
    ),
    check(noDocument.status, toBe(405)),
    check(post.status, toBe(401)),
    check(
      post.headers.get("WWW-Authenticate"),
      toBe(
        'Bearer resource_metadata="https://example.test/.well-known/oauth-protected-resource/mcp/v1?tenant=1"',
      ),
    ),
    check(authCalls, toBe(1)),
    check(
      isErr(originOnly)
        ? ""
        : originOnly.content.url,
      toBe(
        "https://example.test/.well-known/oauth-protected-resource",
      ),
    ),
    check(
      refused.every((value) =>
        isErr(
          protectedResourceMetadata({
            resource: value,
          }),
        ),
      ),
      toBe(true),
    ),
  ]);
});
