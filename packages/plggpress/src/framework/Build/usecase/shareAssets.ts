import { createHash } from "node:crypto";

/**
 * The attribute the shell marks its site-wide stylesheet
 * with: the one `<style>` every page carries byte for byte
 * (plggstrap's framework sheet and the theme's base
 * sheet), which the build moves into one cached file.
 */
export const sharedStyleAttr =
  "data-shared-sheet";

/** One built page: where it is written, and its HTML. */
export type BuiltPage = Readonly<{
  file: string;
  html: string;
}>;

/** A file the sharing pass adds to the build. */
export type SharedAsset = Readonly<{
  file: string;
  body: string;
}>;

// a script block shared by at least this many pages and
// at least this long earns its own file; a short one costs
// more as a request than it saves as bytes
const minShares = 2;
const minScriptBytes = 512;

const hashOf = (body: string): string =>
  createHash("sha256")
    .update(body)
    .digest("hex")
    .slice(0, 16);

const sharedStyle = new RegExp(
  "<style " +
    sharedStyleAttr +
    '(?:="")?>([\\s\\S]*?)</style>',
);
const plainScript =
  /<script>([\s\S]*?)<\/script>/g;

/**
 * Every word-like token anywhere in the site's built text
 * — markup, inline scripts and script files alike. A
 * class a script adds at run time is named in that
 * script's text, so it is found here too, and its rules
 * survive pruning.
 */
export const tokensOf = (
  texts: ReadonlyArray<string>,
): ReadonlySet<string> =>
  new Set(
    texts.flatMap((t) =>
      Array.from(
        t.matchAll(/-?[A-Za-z_][\w-]*/g),
        (m) => m[0],
      ),
    ),
  );

// split a CSS body into top-level pieces: a rule
// `selector{...}` or an at-rule, each with its braces
// balanced, strings and comments respected
const pieces = (
  css: string,
): ReadonlyArray<string> => {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  let quote = "";
  for (let i = 0; i < css.length; i++) {
    const c = css.charAt(i);
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (
      c === "/" &&
      css.charAt(i + 1) === "*"
    ) {
      const end = css.indexOf("*/", i + 2);
      i = end < 0 ? css.length : end + 1;
    } else if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        out.push(css.slice(start, i + 1));
        start = i + 1;
      }
    } else if (c === ";" && depth === 0) {
      out.push(css.slice(start, i + 1));
      start = i + 1;
    }
  }
  const rest = css.slice(start).trim();
  return rest ? [...out, rest] : out;
};

// the classes a selector requires; a selector with an
// escape is left alone (kept), being outside what the
// kit writes. A class inside a pseudo-class's parentheses
// (`:is(.a,.b)`, `:not(.c)`, `:has(.d)`) is one choice or
// a condition, not a requirement, so only the classes
// outside every parenthesis count
const outsideParens = (
  selector: string,
): string =>
  selector.includes("(")
    ? outsideParens(
        selector.replace(/\([^()]*\)/g, ""),
      )
    : selector;
const classesOf = (
  selector: string,
): ReadonlyArray<string> | undefined =>
  selector.includes("\\")
    ? undefined
    : Array.from(
        outsideParens(
          selector.replace(/\[[^\]]*\]/g, ""),
        ).matchAll(/\.(-?[A-Za-z_][\w-]*)/g),
        (m) => m[1] ?? "",
      );

// split a selector list at its top-level commas
const selectors = (
  list: string,
): ReadonlyArray<string> => {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list.charAt(i);
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) {
      out.push(list.slice(start, i));
      start = i + 1;
    }
  }
  return [...out, list.slice(start)];
};

// a script that builds a class from the kit's prefix
// names only its tail, led by the `-`
// (`p + "-sidebar-toggle"`) or not (`hook("btn-corner")`),
// so a class counts as used when any tail of it is
const isUsed = (
  name: string,
  used: ReadonlySet<string>,
): boolean =>
  used.has(name) ||
  Array.from(name.matchAll(/-/g), (m) => [
    name.slice(m.index),
    name.slice(m.index + 1),
  ])
    .flat()
    .some((tail) => used.has(tail));

const grouping =
  /^@(media|supports|container|layer)\b/;

/**
 * Drops every rule whose selectors all name a class the
 * site never uses. A selector naming no class (`:root`,
 * `html`, an attribute) is kept, and so is every at-rule
 * that is not a grouping one (`@keyframes`,
 * `@font-face`, `@property`, `@import`); a grouping rule
 * is pruned inside and dropped when emptied.
 */
/**
 * A stylesheet without its comments. A comment is read
 * before a string can open, so a quote in its prose (`the
 * children's line`) never swallows the rules after it.
 */
export const stripComments = (
  css: string,
): string =>
  css.replace(
    /("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*')|\/\*[\s\S]*?\*\//g,
    (_, quoted: string | undefined) =>
      quoted ?? "",
  );

export const pruneCss = (
  css: string,
  used: ReadonlySet<string>,
): string =>
  pieces(stripComments(css))
    .map((piece): string => {
      const open = piece.indexOf("{");
      if (open < 0) return piece;
      const head = piece.slice(0, open).trim();
      const body = piece.slice(open + 1, -1);
      if (head.startsWith("@"))
        return grouping.test(head)
          ? ((inner: string): string =>
              inner.trim()
                ? head + "{" + inner + "}"
                : "")(pruneCss(body, used))
          : piece;
      const kept = selectors(head).filter((sel) =>
        ((classes) =>
          classes === undefined ||
          classes.every((c) => isUsed(c, used)))(
          classesOf(sel),
        ),
      );
      return kept.length
        ? kept.map((s) => s.trim()).join(",") +
            "{" +
            body +
            "}"
        : "";
    })
    .join("");

/**
 * Whitespace the CSS grammar does not need: line breaks
 * and the spaces beside braces, semicolons and colons
 * that end a declaration's name. Strings are kept as
 * written.
 */
export const minifyCss = (
  css: string,
): string => {
  let out = "";
  let quote = "";
  for (let i = 0; i < css.length; i++) {
    const c = css.charAt(i);
    if (quote) {
      out += c;
      if (c === "\\") out += css.charAt(++i);
      else if (c === quote) quote = "";
      continue;
    }
    // a comment goes whole: its prose may hold a quote
    // that is no string
    if (c === "/" && css.charAt(i + 1) === "*") {
      const end = css.indexOf("*/", i + 2);
      i = end < 0 ? css.length : end + 1;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      out += c;
    } else if (/\s/.test(c)) {
      const prev = out.charAt(out.length - 1);
      let j = i;
      while (
        j + 1 < css.length &&
        /\s/.test(css.charAt(j + 1))
      )
        j++;
      const next = css.charAt(j + 1);
      i = j;
      if (
        prev !== "" &&
        !"{};,".includes(prev) &&
        !"{};,".includes(next)
      )
        out += " ";
    } else out += c;
  }
  return out;
};

/**
 * The site's shared bytes moved into cached files: the
 * shell's shared stylesheet — pruned to the classes the
 * site uses and minified — and every inline script that
 * several pages carry identically. Each page then links
 * the file in the same place the block stood, so the
 * cascade and the run order are unchanged. Files are
 * named by their content's hash, so a change is a new
 * name and a cached copy is never stale. `keep` names
 * classes whose rules stay though no page carries them:
 * markup a site adds to its pages after the build.
 */
export const shareAssets = (
  pages: ReadonlyArray<BuiltPage>,
  scriptFiles: ReadonlyArray<string>,
  base: string,
  keep: ReadonlyArray<string> = [],
): Readonly<{
  pages: ReadonlyArray<BuiltPage>;
  assets: ReadonlyArray<SharedAsset>;
}> => {
  const prefix = base.endsWith("/")
    ? base
    : base + "/";
  // the stylesheet's own text names every class it
  // styles, so it is left out of the reckoning
  const used = tokensOf([
    ...pages.map((p) =>
      p.html.replace(sharedStyle, ""),
    ),
    ...scriptFiles,
    keep.join(" "),
  ]);
  const assets = new Map<string, SharedAsset>();
  const asset = (
    ext: string,
    body: string,
  ): string => {
    const name =
      "assets/pm." + hashOf(body) + "." + ext;
    assets.set(name, { file: name, body });
    return prefix + name;
  };
  const counts = new Map<string, number>();
  pages.forEach((p) =>
    new Set(
      Array.from(
        p.html.matchAll(plainScript),
        (m) => m[1] ?? "",
      ),
    ).forEach((s) =>
      counts.set(s, (counts.get(s) ?? 0) + 1),
    ),
  );
  const styleHref = new Map<string, string>();
  const shared = pages.map(
    (p): BuiltPage => ({
      file: p.file,
      html: p.html
        .replace(
          sharedStyle,
          (_, css: string) => {
            const known = styleHref.get(css);
            const href =
              known ??
              asset(
                "css",
                minifyCss(pruneCss(css, used)),
              );
            styleHref.set(css, href);
            return (
              '<link rel="stylesheet" href="' +
              href +
              '">'
            );
          },
        )
        .replace(
          plainScript,
          (whole, js: string) =>
            (counts.get(js) ?? 0) >= minShares &&
            js.length >= minScriptBytes
              ? '<script src="' +
                asset("js", js) +
                '"></script>'
              : whole,
        )
        // the styles that stay inline (an island's sheet,
        // the page's atomic rules) are minified in place
        .replace(
          /(<style(?: [^>]*)?>)([\s\S]*?)(<\/style>)/g,
          (
            _,
            open: string,
            css: string,
            close: string,
          ) => open + minifyCss(css) + close,
        ),
    }),
  );
  return {
    pages: shared,
    assets: Array.from(assets.values()),
  };
};
