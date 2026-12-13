import { type PaneTarget } from "plggstrap/Navigate/usecase/paneComposition";

export type LocalPaneColumn = Readonly<{
  node: HTMLElement;
  activate: () => void;
}>;

export const localPaneColumn = async (
  entry: PaneTarget,
  href: string,
  columnAttr: string,
  spanAttr: string,
  signal: AbortSignal,
): Promise<LocalPaneColumn | undefined> => {
  if (entry.origin !== location.origin)
    return undefined;
  const wanted = new URL(href);
  if (wanted.origin !== location.origin)
    return undefined;
  try {
    const response = await fetch(href, {
      mode: "same-origin",
      credentials: "same-origin",
      redirect: "follow",
      signal,
    });
    if (
      !response.ok ||
      !URL.canParse(response.url) ||
      new URL(response.url).origin !==
        location.origin ||
      new URL(response.url).pathname.replace(
        /\/$/,
        "",
      ) !== wanted.pathname.replace(/\/$/, "") ||
      !response.headers
        .get("content-type")
        ?.toLowerCase()
        .startsWith("text/html")
    )
      return undefined;
    const html = await response.text();
    if (signal.aborted) return undefined;
    const parsed =
      new DOMParser().parseFromString(
        html,
        "text/html",
      );
    const page =
      parsed.querySelector<HTMLElement>(
        "[" + columnAttr + "]",
      );
    if (!page) return undefined;
    const node = document.importNode(page, true);
    if (entry.span)
      node.setAttribute(spanAttr, entry.span);

    // Local SSG pages can carry trusted island assets. Defer the side effects
    // until the caller commits this prepared column.
    const initializer =
      parsed.querySelector<HTMLScriptElement>(
        "body > script[data-column-init]",
      );
    if (initializer) {
      const data = parsed.querySelector(
        'body > script[type="application/json"][data-column-data]',
      );
      if (data)
        node.appendChild(
          document.importNode(data, true),
        );
    }
    return {
      node,
      activate: () => {
        if (!initializer) return;
        for (const style of parsed.querySelectorAll<HTMLStyleElement>(
          "head > style[data-column-style]",
        )) {
          const styles = Array.from(
            document.querySelectorAll<HTMLStyleElement>(
              "style[data-column-style]",
            ),
          );
          if (
            styles.every(
              (existing) =>
                existing.dataset.columnStyle !==
                style.dataset.columnStyle,
            )
          )
            document.head.appendChild(
              document.importNode(style, true),
            );
        }
        if (
          !document.querySelector(
            "script[data-column-init]",
          )
        ) {
          const script =
            document.createElement("script");
          script.type = "module";
          script.setAttribute(
            "data-column-init",
            "",
          );
          script.textContent =
            initializer.textContent;
          document.head.appendChild(script);
        }
      },
    };
  } catch {
    return undefined;
  }
};
