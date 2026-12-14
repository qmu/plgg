# Join two sites by columns

Suppose your handbook links to a catalog on another site. Add the catalog’s origin to `partners` in the handbook, and the handbook’s origin to `embedders` in the catalog. To let readers start from either site, set both lists on each side.

Place this declaration in the handbook config, substituting the actual origins, then add `...connections` to the default-exported object. Use `frames` for a third-party widget the site already embeds. This grants permission to frame the widget without making it a column partner.

```ts
const connections = {
  partners: ["https://catalog.example.com"],
  embedders: ["https://catalog.example.com"],
  frames: ["https://widgets.example.com"],
};
```

Enter an exact HTTPS origin, including a port if needed. Leave off the trailing slash, path, and wildcards. HTTP is accepted for `localhost` and `127.0.0.1` during development. Rebuild the sites and apply the [response headers](/operations/) after changing the lists.

## Publish the columns

A static build with `embedders` emits `site.pane.json` in each locale directory and `index.pane.json` beside each public Markdown page. Deploy through the documentation Worker, with `/*.pane.json` routed to the Worker first. Its embedder list must match the build. Test both the root and deep locale paths from an allowed origin and a denied origin.

Readers open partners natively by default; build with `PLGGPRESS_NATIVE_PANES=0` to fall back to frames. Keep the publisher artifacts available if you roll back the reader. During mixed-version operation the serving site keeps its `frame-ancestors` allow-list and its compatibility bridge for older readers.

## What the reader sees

An ordinary link opens an allowed partner beside the current site. The partner shell shows its name, hostname, sidebar and page columns. Links to further documentation can open in the strip. Query-bearing links, files and links from a partner back to the host open directly. If a publisher is unavailable, a closable fallback links to the original page. The address and Back restore the open composition.

## What each site controls

The host renders a checked JSON tree with its own theme and controls. Images and interactive diagrams link to their originals. Partner HTML, styles and executable content stay on the original site. An origin in a pasted composition can only open if the host already lists it as a partner. A composition holds the current page plus at most twelve additional pages.

The native reader's `frame-src` permits the site itself and the explicit `frames` list. If you set a site-wide `connect-src`, include the partner origins. The publisher's Worker controls cross-origin JSON access independently of framing.

| Browser result | Check |
| --- | --- |
| The fallback appears for a valid partner page | Check that both JSON assets exist under the page's deployed locale, including the terminal slash before `index.pane.json`. |
| JSON works directly but the browser blocks the cross-origin read | Check the publisher Worker's route and the exact reader origin in `embedders`. |
| Both assets return JSON but the page still falls back | Check that the schema version, locale and revision agree across the two assets. |

## Open a fixed public page from another app

The versioned example in `plggstrap-example` opens the public plggpress page `/guide/` in a column. From that package, run `npm run build:joining` and then `npm run demo:joining`. Follow the link at `http://localhost:51820/`. The child runs on port 51821. Its ordinary `/edit/` page and its 404 responses deny framing.
