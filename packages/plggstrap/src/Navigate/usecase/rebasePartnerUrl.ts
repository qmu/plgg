import {
  paneConstants,
  type PaneConstants,
} from "plggstrap/Navigate/model/PaneJson";

export type PaneSiteBinding = Readonly<{
  base: string;
  lang: string;
  revision: string;
}>;
export type PanePageLocation = Readonly<{
  origin: string;
  route: string;
  file: string;
}>;

export const makePaneUrls = (
  constants: PaneConstants,
) => {
  const unsafe = /[\\\s\p{Cc}]/u;
  const loopback = (hostname: string): boolean =>
    ["localhost", "127.0.0.1", "[::1]"].includes(
      hostname,
    );
  const parse = (
    value: string,
    base?: string,
  ): URL | undefined =>
    URL.canParse(value, base)
      ? new URL(value, base)
      : undefined;

  const originAllowed = (
    allow: ReadonlyArray<string>,
    value: string,
  ): boolean => {
    const url = parse(value);
    return (
      !!url &&
      url.origin === value &&
      !/[*;,]/.test(value) &&
      (url.protocol === "https:" ||
        (url.protocol === "http:" &&
          loopback(url.hostname))) &&
      allow.includes(value)
    );
  };

  const segmentAllowed = (
    segment: string,
  ): boolean => {
    if (
      !/^(?:[A-Za-z0-9._~!$&'()+,;=:@-]|%[0-9A-F]{2})+$/.test(
        segment,
      )
    )
      return false;
    // UTF-8 decoding is a platform boundary and can reject malformed input.
    try {
      const decoded = decodeURIComponent(segment);
      return (
        decoded !== "." &&
        decoded !== ".." &&
        !/[/\\%\p{Cc}]/u.test(decoded) &&
        !Array.from(
          segment.matchAll(/%([0-9A-F]{2})/g),
        ).some(([escape]) =>
          /^[A-Za-z0-9_.!~*'()-]$/.test(
            String.fromCharCode(
              parseInt(escape.slice(1), 16),
            ),
          ),
        )
      );
    } catch {
      return false;
    }
  };

  const directory = (value: string): boolean =>
    value === "/" ||
    (value.length <= 4096 &&
      value.startsWith("/") &&
      value.endsWith("/") &&
      value
        .slice(1, -1)
        .split("/")
        .every(segmentAllowed));

  const manifestBase = (
    site: string,
    route: string,
  ): string | undefined => {
    const base = site.slice(
      0,
      -constants.siteFile.length,
    );
    return site.endsWith(constants.siteFile) &&
      directory(base) &&
      route.startsWith(base)
      ? base
      : undefined;
  };

  const rebase = (
    page: string,
    allow: ReadonlyArray<string>,
    value: string,
  ): URL | undefined => {
    if (
      !value ||
      value.length > 4096 ||
      unsafe.test(value) ||
      value.startsWith("//")
    )
      return undefined;
    // A written authority with userinfo is ambiguous even when it is empty.
    const scheme = /^[a-z][a-z0-9+.-]*:/i.exec(
      value,
    );
    const authority =
      /^https?:\/\/([^/?#]+)/i.exec(value)?.[1];
    if (
      scheme &&
      (!authority || authority.includes("@"))
    )
      return undefined;
    const url = parse(value, page);
    return url &&
      !url.username &&
      !url.password &&
      (url.protocol === "https:" ||
        (url.protocol === "http:" &&
          originAllowed(allow, url.origin)))
      ? url
      : undefined;
  };

  const pageLocation = (
    allow: ReadonlyArray<string>,
    value: string,
  ): PanePageLocation | undefined => {
    if (value.length > 4096 || unsafe.test(value))
      return undefined;
    const match =
      /^(https?:\/\/[^/?#]+)(\/[^?#]*)?$/.exec(
        value,
      );
    if (!match) return undefined;
    const [, origin, path = "/"] = match;
    if (!origin || !originAllowed(allow, origin))
      return undefined;
    const route = path.endsWith("/")
      ? path
      : path + "/";
    if (!directory(route)) return undefined;
    const file =
      origin + route + constants.pageFile;
    const url = parse(file);
    return url?.origin === origin &&
      url.pathname === route + constants.pageFile
      ? { origin, route, file }
      : undefined;
  };

  return {
    originAllowed,
    directory,
    manifestBase,
    rebase,
    pageLocation,
  };
};

const paneUrls = makePaneUrls(paneConstants);
export const panePageUrlOf =
  paneUrls.pageLocation;
export const rebasePartnerUrl = paneUrls.rebase;
