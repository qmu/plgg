// A node's link, as written in the DSL, read the way a
// Markdown link on the same page is read: a `.md` file
// names its built page, and a relative path is taken
// from the page the diagram stands in.

const schemed = /^[a-z][a-z0-9+.-]*:/i;

const withoutMd = (path: string) => {
  const hash = path.indexOf("#");
  const body =
    hash < 0 ? path : path.slice(0, hash);
  const fragment =
    hash < 0 ? "" : path.slice(hash);
  return (
    (body.endsWith("/index.md")
      ? body.slice(0, -"index.md".length)
      : body.endsWith(".md")
        ? body.slice(0, -".md".length)
        : body) + fragment
  );
};

/** The address a node's link leads to, read from
 * `page` (the address of the page holding the diagram)
 * under the site's `base` path. */
export const linkHref = (
  link: string,
  page: string,
  base = "/",
): string =>
  schemed.test(link) || link.startsWith("//")
    ? link
    : new URL(
        link.startsWith("/")
          ? base.replace(/\/$/, "") +
            withoutMd(link)
          : withoutMd(link),
        page,
      ).href;

// plggmatic's document column marker: its value is the
// column's own route under the site's base
const columnMarker = "data-pm-column";

/** The page a diagram stands in, and the site's base:
 * the column's own route when the diagram is in a
 * column opened beside the first, else the address
 * bar. */
const placeOf = (from: Element) => {
  const column = from.closest(
    "[" + columnMarker + "]",
  );
  const head = document.querySelector(
    "[" + columnMarker + "]",
  );
  const headRoute =
    head?.getAttribute(columnMarker) ?? "";
  const path = window.location.pathname;
  const base =
    headRoute &&
    path.length > headRoute.length &&
    path.endsWith(headRoute)
      ? path.slice(0, -headRoute.length)
      : "";
  const route =
    column?.getAttribute(columnMarker) ?? "";
  return {
    page:
      column && route
        ? new URL(
            (base + route).replace(
              /\/{2,}/g,
              "/",
            ),
            window.location.origin,
          ).href
        : window.location.href,
    base: base || "/",
  };
};

/** Follow a node's link from the diagram `from` stands
 * in. The link is clicked as an ordinary anchor placed
 * in the diagram, so the page's own navigation decides
 * where it opens: beside the diagram's column as a new
 * plggmatic column, or as the next page. */
export const followLink = (
  link: string,
  from: Element,
  modified: Readonly<{
    newTab: boolean;
  }> = { newTab: false },
) => {
  const place = placeOf(from);
  const href = linkHref(
    link,
    place.page,
    place.base,
  );
  if (modified.newTab) {
    window.open(href, "_blank", "noopener");
    return;
  }
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.hidden = true;
  // beside the diagram, not in it: the diagram keeps
  // its own clicks to itself
  from.after(anchor);
  anchor.click();
  anchor.remove();
};
