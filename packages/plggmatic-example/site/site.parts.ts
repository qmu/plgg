import { pageWidget } from "../src/site/pagePart.ts";

// The one part the guide's site adds: a page of the
// catalog, drawn as the site is built and operated through
// the catalog's own program.
export default {
  parts: [
    {
      name: "plggmatic-page",
      // The document chrome is put together by the
      // runtime; until it has, the shell stays hidden so
      // the default header never flashes. A late reveal
      // keeps the page readable if the runtime fails.
      css: [
        ".vp-shell:not(.plggmatic-doc-chrome){visibility:hidden;animation:plggmatic-chrome-reveal 0s 1.5s forwards}",
        "@keyframes plggmatic-chrome-reveal{to{visibility:visible}}",
      ].join(""),
      render: (code: string) =>
        pageWidget(code.trim()),
      runtime: new URL(
        "../dist/site-island.js",
        import.meta.url,
      ).href,
    },
  ],
};
