import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import { docsWorker } from "plgg-cms/edge";
import { paneAssetFetch } from "plgg-cms/public/paneAssetFetch";

const a = "https://first.example";
const b = "https://second.example";
const home = "https://docs.example";
const pane = home + "/en/guide/index.pane.json";
const cors = "access-control-allow-origin";

const serve = paneAssetFetch([a, b], {
  fetch: async (request) =>
    new Response(
      request.method === "HEAD"
        ? null
        : JSON.stringify({
            url: request.url,
            origin: request.headers.get("origin"),
            cookie: request.headers.get("cookie"),
            authorization: request.headers.get(
              "authorization",
            ),
            range: request.headers.get("range"),
          }),
      {
        headers: {
          "content-type":
            "application/json; charset=utf-8",
          "access-control-allow-origin": "*",
          "access-control-allow-credentials":
            "true",
          vary: "Accept-Encoding, origin",
          etag: '"rev"',
        },
      },
    ),
});

test("pane reads isolate allowed origins and clear request and response credentials", async () => {
  const read = (origin: string) =>
    serve(
      new Request(pane + "?tracking=1", {
        headers: {
          origin,
          cookie: "a=b",
          authorization: "Bearer token",
          range: "bytes=0-1",
        },
      }),
    );
  const first = await read(a);
  const second = await read(b);
  const anonymous = await serve(
    new Request(pane),
  );
  const same = await read(home);
  return all([
    check(first.headers.get(cors), toBe(a)),
    check(second.headers.get(cors), toBe(b)),
    check(
      first.headers.get(
        "access-control-allow-credentials",
      ),
      toBe(null),
    ),
    check(
      first.headers.get("vary"),
      toBe("Origin, Accept-Encoding"),
    ),
    check(
      first.headers.get("cache-control"),
      toBe("private, no-cache"),
    ),
    check(
      anonymous.headers.get(cors),
      toBe(null),
    ),
    check(same.headers.get(cors), toBe(null)),
    check(
      await first.text(),
      toBe(
        JSON.stringify({
          url: pane,
          origin: null,
          cookie: null,
          authorization: null,
          range: null,
        }),
      ),
    ),
  ]);
});

test("pane requests deny malformed origins and custom preflights", async () => {
  const denied = await Promise.all(
    [
      "null",
      "https://unknown.example",
      a + ", " + b,
      a + "/",
    ].map((origin) =>
      serve(
        new Request(pane, {
          headers: { origin },
        }),
      ),
    ),
  );
  const preflight = (
    headers: Record<string, string>,
  ) =>
    serve(
      new Request(pane, {
        method: "OPTIONS",
        headers: {
          origin: a,
          "access-control-request-method": "GET",
          ...headers,
        },
      }),
    );
  const allowed = await preflight({});
  const custom = await preflight({
    "access-control-request-headers":
      "authorization",
  });
  const other = await serve(
    new Request(pane, {
      method: "PUT",
      headers: { origin: a },
    }),
  );
  return all([
    ...denied.flatMap((response) => [
      check(response.status, toBe(403)),
      check(
        response.headers.get(cors),
        toBe(null),
      ),
      check(
        response.headers.get("cache-control"),
        toBe("no-store"),
      ),
    ]),
    check(allowed.status, toBe(204)),
    check(allowed.headers.get(cors), toBe(a)),
    check(
      allowed.headers.get(
        "access-control-allow-methods",
      ),
      toBe("GET, HEAD, OPTIONS"),
    ),
    check(allowed.body, toBe(null)),
    check(custom.status, toBe(405)),
    check(other.status, toBe(405)),
    check(
      other.headers.get("allow"),
      toBe("GET, HEAD, OPTIONS"),
    ),
  ]);
});

test("pane delivery preserves validators and handles misses, redirects and binding failures", async () => {
  const read = (response: Response) =>
    paneAssetFetch([a], {
      fetch: async () => response,
    })(
      new Request(pane, {
        headers: {
          origin: a,
          "if-none-match": '"rev"',
        },
      }),
    );
  const cached = await read(
    new Response(null, {
      status: 304,
      headers: { etag: '"rev"' },
    }),
  );
  const missing = await read(
    new Response("<html>missing</html>", {
      headers: { "content-type": "text/html" },
    }),
  );
  const redirect = await read(
    Response.redirect(home + "/other/"),
  );
  const unavailable = await paneAssetFetch([a], {
    fetch: () =>
      Promise.reject(
        new Error("asset binding offline"),
      ),
  })(
    new Request(pane, {
      method: "HEAD",
      headers: { origin: a },
    }),
  );
  const head = await serve(
    new Request(pane, {
      method: "HEAD",
      headers: { origin: a },
    }),
  );
  return all([
    check(cached.status, toBe(304)),
    check(
      cached.headers.get("etag"),
      toBe('"rev"'),
    ),
    check(cached.headers.get(cors), toBe(a)),
    check(cached.body, toBe(null)),
    check(missing.status, toBe(404)),
    check(missing.headers.get(cors), toBe(a)),
    check(
      await missing.text(),
      toBe('{"error":"Pane asset missing"}'),
    ),
    check(redirect.status, toBe(404)),
    check(
      redirect.headers.get("location"),
      toBe(null),
    ),
    check(unavailable.status, toBe(502)),
    check(unavailable.headers.get(cors), toBe(a)),
    check(unavailable.body, toBe(null)),
    check(head.status, toBe(200)),
    check(head.body, toBe(null)),
  ]);
});

test("docs workers apply the pane policy only to reserved filenames", async () => {
  const worker = docsWorker({
    name: "fixture",
    origin: home,
    rows: [],
    embedders: [a],
  });
  const assets = {
    ASSETS: {
      fetch: async () =>
        new Response("{}", {
          headers: {
            "content-type": "application/json",
          },
        }),
    },
  };
  const fetch = (path: string) =>
    worker.fetch(
      new Request(path, {
        headers: { origin: a },
      }),
      assets,
    );
  return all([
    check(
      (await fetch(pane)).headers.get(cors),
      toBe(a),
    ),
    check(
      (
        await fetch(home + "/site.pane.json")
      ).headers.get(cors),
      toBe(a),
    ),
    check(
      (
        await fetch(home + "/other.pane.json")
      ).headers.get(cors),
      toBe(null),
    ),
  ]);
});
