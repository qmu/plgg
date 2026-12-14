import {
  all,
  check,
  test,
  toBe,
} from "plgg-test";
import { paneConstants } from "plggstrap/Navigate/model/PaneJson";
import { makePaneUrls } from "plggstrap/Navigate/usecase/rebasePartnerUrl";
import { makePaneCodec } from "plggstrap/Navigate/usecase/asPaneJson";
import { makePartnerPageFetcher } from "plggstrap/Navigate/usecase/fetchPartnerPage";

const origin = "https://docs.example";
const target = origin + "/en/guide/";
const pageUrl = target + "index.pane.json";
const siteUrl = origin + "/en/site.pane.json";
const pageRevision = "a".repeat(64);
const page = {
  v: 1,
  revision: pageRevision,
  route: "/en/guide/",
  site: "/en/site.pane.json",
  lang: "en",
  title: "Guide",
  body: [],
  layout: "doc",
};
const colors = (keys: ReadonlyArray<string>) =>
  Object.fromEntries(
    keys.map((key) => [key, "#123456"]),
  );
const scheme = {
  palette: colors(paneConstants.colors),
  syntax: colors(paneConstants.syntaxKinds),
};
const site = {
  v: 1,
  revision: pageRevision,
  base: "/en/",
  lang: "en",
  title: "Docs",
  copyright: "Docs",
  nav: [],
  sidebar: [],
  languages: [],
  social: [],
  sidebarStyle: "tree",
  sidebarGroups: "toggle",
  contentWidth: "fill",
  theme: { light: scheme, dark: scheme },
};
const urls = makePaneUrls(paneConstants);
const codec = makePaneCodec(paneConstants, urls);
const limits = {
  pageBytes: 1024,
  siteBytes: 4096,
  deadline: 4000,
  capacity: { page: 16, site: 8 },
  ttl: 60000,
};
const accept = (
  url: string,
  body: BodyInit,
): Response => {
  const response = new Response(body, {
    headers: {
      "Content-Type":
        "Application/JSON; charset=utf-8",
    },
  });
  Object.defineProperty(response, "url", {
    value: url,
  });
  return response;
};
const address = (
  input: RequestInfo | URL,
): string =>
  input instanceof Request
    ? input.url
    : String(input);

test("partner fetch is anonymous, rejects redirects and reuses validated manifest and page", async () => {
  const calls: Array<{
    url: string;
    init: RequestInit | undefined;
  }> = [];
  const load = makePartnerPageFetcher(
    urls,
    codec,
    [origin],
    limits,
    async (input, init) => {
      const url = address(input);
      calls.push({ url, init });
      return accept(
        url,
        JSON.stringify(
          url === siteUrl ? site : page,
        ),
      );
    },
  );
  const signal = new AbortController().signal;
  const first = await load(target, signal);
  const second = await load(target, signal);
  const denied = await load(
    "https://other.example/",
    signal,
  );
  return all([
    check(first?.site.title, toBe("Docs")),
    check(second?.page.title, toBe("Guide")),
    check(denied, toBe(undefined)),
    check(
      calls.map((call) => call.url).join(" "),
      toBe(pageUrl + " " + siteUrl),
    ),
    check(
      calls[0]?.init?.credentials,
      toBe("omit"),
    ),
    check(
      calls[0]?.init?.redirect,
      toBe("error"),
    ),
    check(
      calls[0]?.init?.referrerPolicy,
      toBe("no-referrer"),
    ),
  ]);
});

test("partner transport retries a mismatched manifest once and rejects an unbound manifest path before fetching", async () => {
  const calls: Array<string> = [];
  const load = makePartnerPageFetcher(
    urls,
    codec,
    [origin],
    limits,
    async (input, init) => {
      const url = address(input);
      calls.push(
        url +
          (init?.cache === "reload"
            ? " reload"
            : ""),
      );
      const body =
        url === siteUrl
          ? {
              ...site,
              revision:
                init?.cache === "reload"
                  ? pageRevision
                  : "b".repeat(64),
            }
          : page;
      return accept(url, JSON.stringify(body));
    },
  );
  const result = await load(
    target,
    new AbortController().signal,
  );
  const paths: string[] = [];
  const wrong = makePartnerPageFetcher(
    urls,
    codec,
    [origin],
    limits,
    async (input) => {
      const url = address(input);
      paths.push(url);
      return accept(
        url,
        JSON.stringify({
          ...page,
          site: "//other.example/site.pane.json",
        }),
      );
    },
  );
  const blocked = await wrong(
    target,
    new AbortController().signal,
  );
  return all([
    check(
      result?.site.revision,
      toBe(pageRevision),
    ),
    check(
      calls.join(","),
      toBe(
        [
          pageUrl,
          siteUrl,
          pageUrl + " reload",
          siteUrl + " reload",
        ].join(","),
      ),
    ),
    check(blocked, toBe(undefined)),
    check(paths.join(" "), toBe(pageUrl)),
  ]);
});

test("partner transport bounds decoded bytes and rejects bad UTF-8, wrong MIME, and wrong response URLs", async () => {
  let cancelled = false;
  const tooBig = new ReadableStream<Uint8Array>({
    pull: (controller) => {
      controller.enqueue(
        new Uint8Array(limits.pageBytes + 1),
      );
    },
    cancel: () => {
      cancelled = true;
    },
  });
  const attempts = [
    accept(pageUrl, tooBig),
    accept(pageUrl, new Uint8Array([0xc0, 0xaf])),
    accept(
      origin + "/other/index.pane.json",
      JSON.stringify(page),
    ),
    new Response("<html>missing</html>", {
      headers: { "content-type": "text/html" },
    }),
  ];
  const values = await Promise.all(
    attempts.map((response) =>
      makePartnerPageFetcher(
        urls,
        codec,
        [origin],
        limits,
        async () => response,
      )(target, new AbortController().signal),
    ),
  );
  return all([
    check(
      values.every(
        (value) => value === undefined,
      ),
      toBe(true),
    ),
    check(cancelled, toBe(true)),
  ]);
});

test("an aborted partner load cannot leave a rejected or partial entry in cache", async () => {
  const outer = new AbortController();
  let calls = 0;
  const load = makePartnerPageFetcher(
    urls,
    codec,
    [origin],
    limits,
    async (input) => {
      const url = address(input);
      if (++calls === 1) {
        outer.abort();
        return accept(
          url,
          new ReadableStream<Uint8Array>(),
        );
      }
      return accept(
        url,
        JSON.stringify(
          url === siteUrl ? site : page,
        ),
      );
    },
  );
  const first = await load(target, outer.signal);
  const retry = await load(
    target,
    new AbortController().signal,
  );
  return all([
    check(first, toBe(undefined)),
    check(retry?.site.title, toBe("Docs")),
    check(calls, toBe(3)),
  ]);
});
