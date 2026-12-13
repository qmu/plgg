import {
  type InvalidError,
  type Option,
  type Result,
  err,
  isErr,
  none,
  ok,
  some,
  tryCatch,
} from "plgg";
import {
  type JsonObject,
  invalidWire,
} from "plgg-mcp/domain/model/Json";

const prefix =
  "/.well-known/oauth-protected-resource";

export type ProtectedResourceOptions = Readonly<{
  resource: string;
  authorizationServers?: ReadonlyArray<string>;
  scopesSupported?: ReadonlyArray<string>;
  bearerMethodsSupported?: ReadonlyArray<
    "header" | "body" | "query"
  >;
  resourceName?: string;
  resourceDocumentation?: string;
}>;

export type ProtectedResourceMetadata = Readonly<{
  url: string;
  document: JsonObject;
}>;

const invalidUrl = () =>
  invalidWire(
    "Expected an HTTPS URL without credentials or a fragment",
  );
const secureUrl = (
  value: string,
): Result<URL, InvalidError> => {
  const parsed = tryCatch(
    (raw: string) => new URL(raw),
    invalidUrl,
  )(value);
  if (isErr(parsed)) return parsed;
  const url = parsed.content;
  return /^https:\/\/[^/?#@]+/i.test(value) &&
    url.protocol === "https:" &&
    url.username === "" &&
    url.password === "" &&
    !/[\x00-\x20\x7f#\\]/.test(value)
    ? parsed
    : err(invalidUrl());
};

/** Build an RFC 9728 document and its path-specific discovery URL. */
export const protectedResourceMetadata = ({
  resource,
  authorizationServers = [],
  scopesSupported = [],
  bearerMethodsSupported = [],
  resourceName,
  resourceDocumentation,
}: ProtectedResourceOptions): Result<
  ProtectedResourceMetadata,
  InvalidError
> => {
  const url = secureUrl(resource);
  if (isErr(url)) return url;
  if (
    authorizationServers.some(
      (issuer) =>
        issuer.includes("?") ||
        isErr(secureUrl(issuer)),
    ) ||
    (resourceDocumentation !== undefined &&
      isErr(secureUrl(resourceDocumentation))) ||
    scopesSupported.some(
      (scope) =>
        !/^[\x21\x23-\x5b\x5d-\x7e]+$/.test(
          scope,
        ),
    )
  )
    return err(
      invalidWire(
        "Invalid protected-resource metadata",
      ),
    );
  const { origin, pathname, search } =
    url.content;
  return ok({
    url:
      origin +
      prefix +
      (pathname === "/" ? "" : pathname) +
      (search === "" &&
      url.content.href.endsWith("?")
        ? "?"
        : search),
    document: {
      resource,
      ...(authorizationServers.length > 0
        ? {
            authorization_servers: [
              ...authorizationServers,
            ],
          }
        : {}),
      ...(scopesSupported.length > 0
        ? {
            scopes_supported: [
              ...scopesSupported,
            ],
          }
        : {}),
      ...(bearerMethodsSupported.length > 0
        ? {
            bearer_methods_supported: [
              ...bearerMethodsSupported,
            ],
          }
        : {}),
      ...(resourceName === undefined
        ? {}
        : { resource_name: resourceName }),
      ...(resourceDocumentation === undefined
        ? {}
        : {
            resource_documentation:
              resourceDocumentation,
          }),
    },
  });
};

export const protectedResourceChallenge = (
  metadata: ProtectedResourceMetadata,
): string =>
  'Bearer resource_metadata="' +
  metadata.url.replace(/["\\]/g, "\\$&") +
  '"';

export const protectedResourceMetadataRoute =
  (metadata: ProtectedResourceMetadata) =>
  (request: Request): Option<Response> =>
    request.url !== metadata.url
      ? none()
      : some(
          request.method !== "GET"
            ? new Response(null, {
                status: 405,
                headers: {
                  Allow: "GET",
                  "Cache-Control": "no-store",
                },
              })
            : new Response(
                JSON.stringify(metadata.document),
                {
                  headers: {
                    "Content-Type":
                      "application/json",
                    "Cache-Control": "no-store",
                  },
                },
              ),
        );
