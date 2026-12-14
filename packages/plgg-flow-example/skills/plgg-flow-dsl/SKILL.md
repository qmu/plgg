---
name: plgg-flow-dsl
description: "Use when writing, reviewing, or debugging plgg-flow Markdown fences for node diagrams, automatic layouts, or data charts."
---

# Write plgg-flow diagrams

Use a `plgg-flow` fence in Markdown. For a graph whose edges determine placement, start with a layered layout.

```plgg-flow
layout layered down
node API label "Order API"
Web -> API "submit" curve
API -> Queue
```

## Check the DSL

- Write one directive, node, or edge per line. Outside double quotes, `#` starts a comment. Quote names containing spaces or `#` and quote a whole assignment like `"team=Customer Support"`.
- Give each node a unique ID. Use `label` to change its display text. Edges use IDs and create undeclared endpoints, so check for typos if an extra node appears.
- Put spaces around `->`. A quoted token after the target labels the edge. Follow it with an optional route (`straight`, `step`, or `curve`) and optionally `animated`.
- For nesting, declare the parent with `node Team group` and assign a child with `node Review in Team`. The parent ID must exist.

## Choose how to place nodes

- Nodes default to the origin. `at x y [z]` sets the center and keeps the node out of automatic layered placement. Remove `at` to let the layout move it.
- `layout layered` flows right by default. Add `down` for vertical flow. Choose either `depth` to offset successive layers along z or one category axis such as `axis tier UI Logic Storage` with `tier=Logic` on nodes for separate boards.
- For combinations of categories, use `layout rooms`. Declare each axis once. In `view`, assign declared attributes to `x`, `y`, or `z` within a block and to `column` or `row` across blocks.
- Start charts with one `layout` line followed by ordered `axis` lines. For one series per node in `line`, `area`, or `stack`, use exactly two axes, quantity then order. Pair `axis Sales` and `axis Month Jan Feb Mar` with `node East Sales=22,30,41`.
- For `layout sankey`, the first axis names the quantity. With `axis Amount`, put a numeric amount on every edge, as in `Revenue -> Costs Amount=38`.

## Look up details on the plgg-flow MCP server

Use `list_collections` for schemas and `search_content({query: "layered"})` to find topics. Other useful queries include `quoted` and `sankey`.
Call `get_article({collection: "docs", path: "/en/guide/dsl"})` with the relevant English path.

| Path | Topic |
| --- | --- |
| `/en/guide/dsl` | Syntax, links, connection rules, layers, rooms, and views |
| `/en/guide/charts` | Chart selection, axis order, and data requirements |
| `/en/guide/camera` | Coordinates, rotation, and zoom |
| `/en/guide/gallery` | Crossings, nested groups, and sums |
