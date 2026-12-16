/**
 * What `get_article` does with a path that names no
 * article. An agent that guesses a path (from a title,
 * a URL, a heading) gets the article when the guess
 * differs only in spelling, and otherwise the nearest
 * real paths, so it never has to stop at a bare
 * "unavailable".
 */
export type Candidate = Readonly<{
  path: string;
  title: string;
}>;

const base = "https://index.invalid";

// A malformed escape stays as written rather than
// failing the lookup.
const decoded_ = (path: string): string => {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};

/**
 * The spellings of one path that name the same
 * article: a full URL, a missing leading slash, a
 * trailing slash, a `.md` / `.html` suffix, percent
 * escapes and letter case.
 */
export const pathSpellings = (
  requested: string,
): ReadonlyArray<string> => {
  const raw = requested.trim();
  const parsed = URL.canParse(raw)
    ? new URL(raw).pathname
    : (raw.split(/[?#]/)[0] ?? raw);
  // Leading slashes collapse first: `//en/x` must
  // not read `en` as a host.
  const rooted = "/" + parsed.replace(/^\/+/, "");
  const decoded = URL.canParse(rooted, base)
    ? decoded_(new URL(rooted, base).pathname)
    : rooted;
  const bare = decoded
    .replace(/\/index(\.(md|html?))?$/i, "")
    .replace(/\.(md|html?)$/i, "")
    .replace(/\/+$/, "");
  const path = bare === "" ? "/" : bare;
  // The slash-only spelling comes first, so a record
  // whose id is `index` is still found as `/index`.
  return [decoded, path, path.toLowerCase()];
};

const words = (text: string) =>
  new Set(
    text
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 1),
  );

const parentOf = (path: string) =>
  path.slice(0, path.lastIndexOf("/"));

/**
 * The candidates closest to a missed path: shared
 * words in path and title first, then the same parent
 * directory, then path order.
 */
export const nearest = (
  requested: string,
  candidates: ReadonlyArray<Candidate>,
  limit = 5,
): ReadonlyArray<Candidate> => {
  const [, path] = pathSpellings(requested);
  const asked = words(path ?? requested);
  const parent = parentOf(
    (path ?? requested).toLowerCase(),
  );
  return candidates
    .map((c) => {
      const own = words(c.path + " " + c.title);
      const shared = [...asked].filter((w) =>
        own.has(w),
      ).length;
      const sibling =
        parentOf(c.path.toLowerCase()) === parent
          ? 1
          : 0;
      return { c, score: shared * 2 + sibling };
    })
    .filter((hit) => hit.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.c.path.localeCompare(b.c.path),
    )
    .slice(0, limit)
    .map((hit) => hit.c);
};

/**
 * The miss message: names the path asked for, the
 * nearest real paths with their titles, and where
 * paths come from.
 */
export const missMessage = (
  requested: string,
  candidates: ReadonlyArray<Candidate>,
): string => {
  const near = nearest(requested, candidates);
  const lead = `No article at "${requested}". Paths are exact: take them from search_content results.`;
  return near.length === 0
    ? `${lead} Search with words from the title you want.`
    : `${lead} Nearest paths:\n${near
        .map((c) => `- ${c.path} (${c.title})`)
        .join("\n")}`;
};

/**
 * Finds the article a path names under any of its
 * spellings; `undefined` when none does.
 */
export const resolvePath = <
  R extends Readonly<{ path: string }>,
>(
  requested: string,
  rows: ReadonlyArray<R>,
): R | undefined => {
  const exact = rows.find(
    (r) => r.path === requested,
  );
  if (exact !== undefined) return exact;
  const [rooted, path, lower] =
    pathSpellings(requested);
  return (
    rows.find((r) => r.path === rooted) ??
    rows.find((r) => r.path === path) ??
    rows.find(
      (r) => r.path.toLowerCase() === lower,
    )
  );
};
