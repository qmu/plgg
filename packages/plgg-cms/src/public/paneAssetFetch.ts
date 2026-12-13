export type AssetFetcher = Readonly<{
  fetch: (request: Request) => Promise<Response>;
}>;

const methods = "GET, HEAD, OPTIONS";
const json = "application/json; charset=utf-8";

export const isPaneAssetPath = (
  pathname: string,
): boolean =>
  /\/(?:site|index)\.pane\.json$/.test(pathname);

const cleanPath = (path: string): boolean =>
  /^(?:\/(?:[A-Za-z0-9._~!$&'()+,;=:@-]|%[0-9A-F]{2})+)+$/.test(
    path,
  ) && !/%(?:00|2F|5C|25|7F)/.test(path);

const validOrigin = (value: string): boolean =>
  !/[,;*]/.test(value) &&
  URL.canParse(value) &&
  new URL(value).origin === value &&
  /^https?:\/\//.test(value);

const responseHeaders = (
  origin: string,
  status: number,
  upstream?: Headers,
): Headers => {
  const headers = new Headers({
    "cache-control":
      status >= 400
        ? "no-store"
        : "private, no-cache",
    "x-content-type-options": "nosniff",
    "x-robots-tag": "noindex",
  });
  const vary = (upstream?.get("vary") ?? "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean);
  headers.set(
    "vary",
    vary.includes("*")
      ? "*"
      : [
          "Origin",
          ...vary.filter(
            (key) =>
              key.toLowerCase() !== "origin",
          ),
        ].join(", "),
  );
  if (origin)
    headers.set(
      "access-control-allow-origin",
      origin,
    );
  for (const key of [
    "content-type",
    "content-encoding",
    "content-language",
    "etag",
    "last-modified",
  ]) {
    const value = upstream?.get(key);
    if (value) headers.set(key, value);
  }
  return headers;
};

const failure = (
  request: Request,
  origin: string,
  status: number,
  error: string,
): Response => {
  const headers = responseHeaders(origin, status);
  headers.set("content-type", json);
  if (status === 405)
    headers.set("allow", methods);
  return new Response(
    request.method === "HEAD"
      ? null
      : JSON.stringify({ error }),
    { status, headers },
  );
};

const jsonResponse = (
  response: Response,
): boolean =>
  response.headers
    .get("content-type")
    ?.split(";")[0]
    ?.trim()
    .toLowerCase() === "application/json";

const serve = async (
  request: Request,
  assets: AssetFetcher,
  url: URL,
  origin: string,
): Promise<Response> => {
  if (!cleanPath(url.pathname))
    return failure(
      request,
      origin,
      404,
      "Pane asset missing",
    );

  // Use the original asset URL without query, credentials or user-controlled
  // headers. The binding can cache the origin-independent representation.
  const validators = new Headers();
  for (const key of [
    "if-none-match",
    "if-modified-since",
  ]) {
    const validator = request.headers.get(key);
    if (validator !== null)
      validators.set(key, validator);
  }
  try {
    const response = await assets.fetch(
      new Request(url.origin + url.pathname, {
        method: request.method,
        headers: validators,
        redirect: "manual",
      }),
    );
    const valid =
      (response.status === 200 &&
        jsonResponse(response)) ||
      (response.status === 304 &&
        (validators.has("if-none-match") ||
          validators.has("if-modified-since")));
    if (!valid) {
      if (response.body)
        await response.body
          .cancel()
          .catch(() => undefined);
      return failure(
        request,
        origin,
        404,
        "Pane asset missing",
      );
    }
    return new Response(
      request.method === "HEAD" ||
      response.status === 304
        ? null
        : response.body,
      {
        status: response.status,
        headers: responseHeaders(
          origin,
          response.status,
          response.headers,
        ),
      },
    );
  } catch {
    return failure(
      request,
      origin,
      502,
      "Pane asset unavailable",
    );
  }
};

export const paneAssetFetch =
  (
    embedders: ReadonlyArray<string>,
    assets: AssetFetcher,
  ) =>
  (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    if (
      origin !== null &&
      (!validOrigin(origin) ||
        (origin !== url.origin &&
          !embedders.includes(origin)))
    )
      return Promise.resolve(
        failure(
          request,
          "",
          403,
          "Origin denied",
        ),
      );

    const crossOrigin =
      origin && origin !== url.origin
        ? origin
        : "";
    if (request.method === "OPTIONS") {
      const method = request.headers.get(
        "access-control-request-method",
      );
      if (
        !origin ||
        (method !== "GET" && method !== "HEAD") ||
        request.headers.get(
          "access-control-request-headers",
        )
      )
        return Promise.resolve(
          failure(
            request,
            crossOrigin,
            405,
            "Preflight denied",
          ),
        );
      const headers = responseHeaders(
        crossOrigin,
        204,
      );
      headers.set("allow", methods);
      headers.set(
        "access-control-allow-methods",
        methods,
      );
      return Promise.resolve(
        new Response(null, {
          status: 204,
          headers,
        }),
      );
    }
    return request.method === "GET" ||
      request.method === "HEAD"
      ? serve(request, assets, url, crossOrigin)
      : Promise.resolve(
          failure(
            request,
            crossOrigin,
            405,
            "Method denied",
          ),
        );
  };
