---
name: plggstrap-screens
description: "Use when building or reviewing TypeScript screens with plggstrap and plgg-view, especially list/detail navigation, URL state, form controls, sortable tables, and skins."
---

# Build a plggstrap screen

For a list and detail screen, first decide who owns navigation.

## Choose the navigation model

- If the app owns navigation, derive `shell<Msg>({ …, pages })` from the model. Order pages left to right and give each a distinct `route`. Use `close: none()` for a lone page and `close: some(href)` on the last detail page to link to the shorter strip. See `/en/shell` and `/en/first-screen`.
- On a link from a column, keep pages through the source and replace everything to its right with the destination. A sidebar choice replaces the entire strip. Test by selecting two records in succession. The list should stay open with only the second detail beside it. See `/en/open`.
- To let plggstrap manage selection and the URL, pass a menu and collections to `declare`. Map records with `toRow` and `makeRow(id, label)`. With `const program = schedule(declaration)`, mount via `application` from `plgg-view/client` and render `multiColumn(program.scene(model))`. See `/en/declarations`.
- For collection data, use `sync` for in-memory records, `async` for deferred reads, or `dynamic` with `withRows` for rows updated by the host. See `/en/declarations`.

## Wire controls to the model

- Pass a `Msg` directly to `button.onPress`. Handle it in `update` and return a command for effects such as saving. See `/en/buttons`.
- Store field values in the model and pass them back on render. Text inputs use `onInput(value) => Msg`, selects use `onChange`, and checkboxes use `checked` and `onToggle`. Even `numberInput` returns a string. Convert before computing and pass `some(message)` or `none()` as `error`. See `/en/fields` and `/en/number-input`.
- `sortTable` displays rows in the supplied order. Handle the message from `onSort(id)` with `sortedOn(model.sort, id)`. In `view`, use `sortedBy(data, read, model.sort.descending)` for the selected key before mapping records to cells. See `/en/sort-table`.

## Check layout and appearance

- Columns stay side by side below 960px, with one visible at a time. The sidebar switches to a drawer below 1024px. Check that a new detail comes into view on narrow screens. The minimal shell example requires manual scrolling. See `/en/narrow` and `/en/first-screen`.
- Load `kitCss(defaultTheme)` once, importing `defaultTheme` from `plggstrap/style`. For runtime skin changes, install `kitSystemCss(theme)` then `kitAppearanceCss(theme, appearance)` and replace only the second sheet. See `/en/shell`, `/en/first-screen` and `/en/looks`.

## Look up the English guide

On the `plggstrap` MCP server, use `list_collections` to inspect the schema.
Read any cited path with `get_article({ collection: "docs", path: "/en/shell" })`.
For more controls, start at `/en/components` or use `search_content({ query: "sortedOn" })`.
Try `schedule`, `numberInput` or `kitAppearanceCss` then keep the results whose `lang` is `"en"` (`search_content` takes only `query` and `limit`).
