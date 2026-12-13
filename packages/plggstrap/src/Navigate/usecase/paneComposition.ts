import {
  entrySeparator,
  escapeChar,
  fieldSeparator,
  restParam,
  spanParam,
} from "plggstrap/Navigate/usecase/compositionUrl";
import { makePaneUrls } from "plggstrap/Navigate/usecase/rebasePartnerUrl";
import { paneConstants } from "plggstrap/Navigate/model/PaneJson";

export type PaneTarget = Readonly<{
  href: string;
  origin: string;
  path: string;
  span: string;
}>;
const format = {
  entrySeparator,
  escapeChar,
  fieldSeparator,
  restParam,
  spanParam,
  limit: 12,
};

export const makePaneComposition = (
  config: Readonly<typeof format>,
  urls: ReturnType<typeof makePaneUrls>,
  origin: string,
  base: string,
  partners: ReadonlyArray<string>,
) => {
  const N = config.entrySeparator;
  const E = config.escapeChar;
  const F = config.fieldSeparator;
  const R = config.restParam;
  const Q = config.spanParam;
  const escape = (value: string): string =>
    value
      .split(E)
      .join(E + "t")
      .split(N)
      .join(E + "c")
      .split(F)
      .join(E + "f");
  const unescape = (value: string): string =>
    value
      .split(E + "f")
      .join(F)
      .split(E + "c")
      .join(N)
      .split(E + "t")
      .join(E);
  const pct = (value: string): string =>
    encodeURIComponent(value)
      .split("%2F")
      .join("/")
      .split("%2C")
      .join(N)
      .split("%3A")
      .join(F);
  const entryOf = (
    route: string,
    span: string = "",
  ): string =>
    escape(route) +
    (span ? F + escape(span) : "");
  const directory = (path: string): string =>
    path.endsWith("/") ? path : path + "/";

  const local = (
    route: string,
    span: string,
  ): PaneTarget | undefined => {
    const path = directory(route);
    return urls.directory(path) &&
      path.startsWith(base)
      ? {
          origin,
          path,
          href: origin + path,
          span,
        }
      : undefined;
  };
  const target = (
    route: string,
    span: string = "",
  ): PaneTarget | undefined => {
    if (route.startsWith("/"))
      return local(route, span);
    if (route.startsWith(origin + "/"))
      return local(
        route.slice(origin.length),
        span,
      );
    const foreign = urls.pageLocation(
      partners,
      route,
    );
    return foreign
      ? {
          origin: foreign.origin,
          path: foreign.route,
          href: route,
          span,
        }
      : undefined;
  };
  const hostMarker = (
    route: string,
    span: string,
  ): PaneTarget | undefined => {
    const path = directory(route);
    return local(
      path.startsWith(base)
        ? path
        : base + path.slice(1),
      span,
    );
  };
  const hostFirst = (
    entries: ReadonlyArray<PaneTarget>,
    headOrigin: string,
  ): ReadonlyArray<PaneTarget> => [
    ...entries.filter(
      (entry) => entry.origin === headOrigin,
    ),
    ...entries.filter(
      (entry) => entry.origin !== headOrigin,
    ),
  ];
  const encodeEntry = (
    headOrigin: string,
    entry: PaneTarget,
  ): string =>
    entryOf(
      entry.origin === headOrigin
        ? entry.path
        : entry.origin + entry.path,
      entry.span,
    );

  const decode = (
    url: URL,
  ): Readonly<{
    head: PaneTarget | undefined;
    rest: ReadonlyArray<PaneTarget>;
    repair: boolean;
  }> => {
    const head = local(
      url.pathname,
      unescape(url.searchParams.get(Q) ?? ""),
    );
    const raw = url.searchParams.get(R) ?? "";
    const limited = raw
      ? raw.split(N, config.limit)
      : [];
    const entries = limited.flatMap((entry) => {
      const at = entry.indexOf(F);
      const route = unescape(
        at < 0 ? entry : entry.slice(0, at),
      );
      const span =
        at < 0
          ? ""
          : unescape(entry.slice(at + 1));
      const next = target(route, span);
      return next ? [next] : [];
    });
    const rest = hostFirst(entries, origin);
    return {
      head,
      rest,
      repair:
        raw !==
        rest
          .map((entry) =>
            encodeEntry(origin, entry),
          )
          .join(N),
    };
  };
  const urlFor = (
    head: PaneTarget,
    rest: ReadonlyArray<PaneTarget>,
    fragment = "",
  ): string => {
    const query = [
      ...(rest.length
        ? [
            R +
              "=" +
              pct(
                rest
                  .slice(0, config.limit)
                  .map((entry) =>
                    encodeEntry(
                      head.origin,
                      entry,
                    ),
                  )
                  .join(N),
              ),
          ]
        : []),
      ...(head.span
        ? [Q + "=" + pct(escape(head.span))]
        : []),
    ];
    return (
      head.origin +
      head.path +
      (query.length
        ? "?" + query.join("&")
        : "") +
      fragment
    );
  };
  const same = (
    left: PaneTarget,
    right: PaneTarget,
  ): boolean =>
    left.origin === right.origin &&
    left.path === right.path &&
    left.span === right.span;

  const handoff = (
    head: PaneTarget,
    rest: ReadonlyArray<PaneTarget>,
  ): string =>
    urlFor(head, hostFirst(rest, head.origin));

  return {
    entryOf,
    encodeEntry,
    decode,
    target,
    hostMarker,
    same,
    urlFor,
    handoff,
    limit: config.limit,
  };
};

export const paneComposition = (
  origin: string,
  base: string,
  partners: ReadonlyArray<string>,
) =>
  makePaneComposition(
    format,
    makePaneUrls(paneConstants),
    origin,
    base,
    partners,
  );

export const paneCompositionScript = (): string =>
  "(" +
  makePaneComposition.toString() +
  ")(" +
  JSON.stringify(format) +
  ",paneUrls,location.origin,base,partners)";
