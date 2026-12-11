# Organize the sidebar and choose an appearance

The sidebar follows the order of `sidebar` in the config. Each top-level group is a section. Its `items` can be pages or nested groups. Omit `link` for a grouping label and give every leaf an empty `items` array.

To add the supplies page to the sidebar in [Your first site](/start/), put this declaration before the default export in `site.config.ts`. Replace the original `sidebar` property with `...navigation`.

```ts
const navigation = {
  sidebarStyle: "tree",
  sidebarGroups: "toggle",
  controls: "sidebar",
  sidebar: [
    {
      text: "Handbook",
      items: [
        { text: "Home", link: "/", items: [] },
        {
          text: "Supplies",
          link: "/supplies/",
          items: [],
        },
      ],
    },
  ],
};
```

Use `tree` for a single sidebar tree and `toggle` for collapsible sections. Choose `numbered` to number the tree, or `plain` to open the selected section in a separate column. Set `controls` to `"sidebar"` to place the light/dark switch and social links at the foot of the sidebar.

## Link to pages served by your site

A sidebar `link` can point to a route that has no Markdown document. Add `kind: "link"` when your own worker or server serves that route:

```ts
const company = {
  text: "Company",
  items: [
    {
      text: "About",
      link: "/about",
      kind: "link",
      items: [],
    },
    {
      text: "Contact",
      link: "/contact",
      kind: "link",
      items: [],
    },
  ],
} satisfies SidebarGroupInput;
```

Import the `SidebarGroupInput` type from `plggpress` and append `company` to `sidebar`. These entries use the standard plggstrap rows and receive `aria-current="page"` when the rendered active route matches, including a trailing slash. In each language's config, translate `text` and keep the links relative to the site's `base`: `/about` becomes `/en/about` with `base: "/en/"`.

The build allows links to exactly these declared routes, including their query strings and anchors, without requiring a generated document. Child items need their own declaration. Omit `kind`, or use `kind: "doc"`, to retain normal document checks; generated documents still have their anchors checked even if declared as links. External URLs already work without this declaration.

This declaration adds navigation and link-checking metadata; it does not generate a page, route handler, or column title. plggpress renders discovered Markdown pages and its built-in 404. A custom page's server remains responsible for its body, title and active route/column marker; copying another page's HTML does not change those values.

## Column width and skins

Keep the default `contentWidth: "measure"` for prose. With `"fill"`, open pages share the available width, which suits diagrams and catalogs. The `theme` setting takes color palettes for `light` and `dark`. The `appearance` setting takes a skin covering typography, corners, spacing, and motion. For instance, add `import { soft } from "plggstrap";` to the config and set `appearance: soft`. Explore the components and layouts in the [plggstrap catalog](https://plggstrap.qmu.co.jp/).

## Publish each language under its own path

This guide keeps identically named files in separate Japanese and English directories. Its config reads `SITE_LOCALE` at build time to select the title, description, sidebar, and `base`. Japanese uses `/` and English uses `/en/`, so authors can use the same internal paths in both editions. The final sidebar entry switches languages. See [Building and publishing](/operations/) for the output layout.
