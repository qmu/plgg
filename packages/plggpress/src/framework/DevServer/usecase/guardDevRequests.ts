import type { Fetch } from "plggpress/framework";

export const loopbackHosts = [
  "localhost",
  "127.0.0.1",
  "[::1]",
];

/** Apply browser request checks before a document is read, edited or
 * included in a voice session. The proxy owns remote user authentication. */
export const guardDevRequests = (
  allowedHosts: readonly string[],
  next: Fetch,
): Fetch => {
  const hosts = new Set([
    ...loopbackHosts,
    ...allowedHosts.map((host) =>
      host.toLowerCase(),
    ),
  ]);
  return async (request) => {
    const url = new URL(request.url);
    if (!hosts.has(url.hostname))
      return new Response(
        "Unrecognized dev host",
        { status: 403 },
      );
    if (request.method !== "POST")
      return next(request);
    const origin = request.headers.get("origin");
    const site = request.headers.get(
      "sec-fetch-site",
    );
    // A configured tunnel may terminate TLS before the HTTP listener.
    if (
      (origin !== null &&
        origin !== url.origin &&
        origin !== "https://" + url.host) ||
      (site !== null &&
        site !== "same-origin" &&
        site !== "none")
    )
      return new Response(
        "Cross-origin authoring denied",
        { status: 403 },
      );
    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        ?.trim()
        .toLowerCase() !== "application/json"
    )
      return new Response(
        "Authoring requires JSON",
        { status: 415 },
      );
    return next(request);
  };
};
