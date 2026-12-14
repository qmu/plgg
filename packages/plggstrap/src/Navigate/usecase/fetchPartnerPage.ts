import {
  type PanePage,
  type PaneSite,
  paneConstants,
  panePageBytes,
  paneSiteBytes,
} from "plggstrap/Navigate/model/PaneJson";
import { makePaneCodec } from "plggstrap/Navigate/usecase/asPaneJson";
import { makePaneUrls } from "plggstrap/Navigate/usecase/rebasePartnerUrl";

export type PartnerPage = Readonly<{
  page: PanePage;
  site: PaneSite;
}>;

const transportLimits = {
  pageBytes: panePageBytes,
  siteBytes: paneSiteBytes,
  deadline: 4000,
  capacity: { page: 16, site: 8 },
  ttl: 60000,
};

export const makePartnerPageFetcher = (
  urls: ReturnType<typeof makePaneUrls>,
  codec: ReturnType<typeof makePaneCodec>,
  partners: ReadonlyArray<string>,
  limits: Readonly<typeof transportLimits>,
  request: typeof fetch,
) => {
  const cache = <Value>(capacity: number) => {
    const entries = new Map<
      string,
      Readonly<{ value: Value; expires: number }>
    >();
    return {
      get: (key: string): Value | undefined => {
        const found = entries.get(key);
        if (!found) return undefined;
        entries.delete(key);
        if (found.expires <= Date.now())
          return undefined;
        entries.set(key, found);
        return found.value;
      },
      set: (key: string, value: Value): void => {
        entries.delete(key);
        entries.set(key, {
          value,
          expires: Date.now() + limits.ttl,
        });
        if (entries.size > capacity) {
          const oldest = entries.keys().next();
          if (!oldest.done)
            entries.delete(oldest.value);
        }
      },
      delete: (key: string): void => {
        entries.delete(key);
      },
    };
  };
  const pages = cache<PanePage>(
    limits.capacity.page,
  );
  const sites = cache<PaneSite>(
    limits.capacity.site,
  );

  const read = async (
    url: string,
    limit: number,
    signal: AbortSignal,
    fresh: boolean,
  ): Promise<unknown> => {
    const response = await request(url, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      ...(fresh ? { cache: "reload" } : {}),
      signal,
    });
    const type = response.headers
      .get("content-type")
      ?.split(";")[0]
      ?.trim()
      .toLowerCase();
    if (
      response.status !== 200 ||
      response.url !== url ||
      type !== "application/json" ||
      !response.body
    ) {
      await response.body
        ?.cancel()
        .catch(() => undefined);
      return undefined;
    }

    // Read decoded bytes before buffering them. The network Content-Length
    // can describe a compressed representation or be absent.
    const reader = response.body.getReader();
    const bytes: Uint8Array[] = [];
    let length = 0;
    const cancel = (): void => {
      void reader.cancel().catch(() => undefined);
    };
    signal.addEventListener("abort", cancel, {
      once: true,
    });
    try {
      if (signal.aborted) {
        cancel();
        return undefined;
      }
      for (;;) {
        const part = await reader.read();
        if (signal.aborted) return undefined;
        if (part.done) break;
        length += part.value.byteLength;
        if (length > limit) {
          cancel();
          return undefined;
        }
        bytes.push(part.value);
      }
      const text = new TextDecoder("utf-8", {
        fatal: true,
      });
      const chunks = bytes.map((chunk) =>
        text.decode(chunk, { stream: true }),
      );
      chunks.push(text.decode());
      const json: unknown = JSON.parse(
        chunks.join(""),
      );
      return json;
    } finally {
      signal.removeEventListener("abort", cancel);
      reader.releaseLock();
    }
  };

  return async (
    href: string,
    outer: AbortSignal,
  ): Promise<PartnerPage | undefined> => {
    const target = urls.pageLocation(
      partners,
      href,
    );
    if (!target || outer.aborted)
      return undefined;
    const deadline = new AbortController();
    const signal = deadline.signal;
    const abort = (): void => deadline.abort();
    const timer = setTimeout(
      abort,
      limits.deadline,
    );
    outer.addEventListener("abort", abort, {
      once: true,
    });

    const load = async (
      fresh: boolean,
    ): Promise<PartnerPage | undefined> => {
      if (signal.aborted) return undefined;
      const page =
        (!fresh
          ? pages.get(target.file)
          : undefined) ??
        codec.page(
          target.route,
          await read(
            target.file,
            limits.pageBytes,
            signal,
            fresh,
          ),
        );
      if (!page || signal.aborted)
        return undefined;
      const base = urls.manifestBase(
        page.site,
        target.route,
      );
      const url = target.origin + page.site;
      if (
        !base ||
        !URL.canParse(url) ||
        new URL(url).origin !== target.origin ||
        new URL(url).pathname !== page.site
      )
        return undefined;
      const binding = {
        base,
        lang: page.lang,
        revision: page.revision,
      };
      const cached = fresh
        ? undefined
        : sites.get(url);
      const raw =
        cached ??
        (await read(
          url,
          limits.siteBytes,
          signal,
          fresh,
        ));
      if (signal.aborted) return undefined;
      const site = codec.site(binding, raw);
      if (site) {
        sites.set(url, site);
        pages.set(target.file, page);
        return { site, page };
      }
      const revisionDiffers =
        typeof raw === "object" &&
        raw !== null &&
        "revision" in raw &&
        typeof raw.revision === "string" &&
        /^[a-f0-9]{64}$/.test(raw.revision) &&
        raw.revision !== page.revision;
      if (revisionDiffers) {
        sites.delete(url);
        pages.delete(target.file);
        if (!fresh) return load(true);
      }
      return undefined;
    };
    try {
      return await load(false);
    } catch {
      return undefined;
    } finally {
      clearTimeout(timer);
      outer.removeEventListener("abort", abort);
    }
  };
};

export const partnerPageFetcher = (
  partners: ReadonlyArray<string>,
  request: typeof fetch = fetch,
) => {
  const urls = makePaneUrls(paneConstants);
  return makePartnerPageFetcher(
    urls,
    makePaneCodec(paneConstants, urls),
    partners,
    transportLimits,
    request,
  );
};

export const paneFetcherScript = (): string =>
  "(" +
  makePartnerPageFetcher.toString() +
  ")(paneUrls,paneCodec,partners," +
  JSON.stringify(transportLimits) +
  ",fetch)";
