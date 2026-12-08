# plgg-flow

plgg-flow draws diagrams from text written in Markdown. Name the nodes and their connections and the build draws the diagram. Give a node a link, and clicking it opens that page to the right.

```sh
npm install plgg-flow
```

Describe a diagram by naming its nodes and connecting them. Click a card below to open its page to the right.

```plgg-flow
layout layered down
node "Write Markdown" link "./guide/dsl.md"
node "Render at build time" link "./samples/layered.md"
node "Read on the page" link "./guide/gallery.md"
"Write Markdown" -> "Render at build time"
"Render at build time" -> "Read on the page" "after loading"
```

To write your own diagram, start with [nodes and edges](./guide/dsl.md). Use [automatic layout](./samples/layered.md) to place nodes from their connections, or [choose a chart](./guide/charts.md) to place them by quantity, sequence or time.

[Three worked diagrams](./guide/gallery.md) show how to use depth, nest groups and sum inputs. To embed a diagram in your own Markdown page, follow the [plggpress documentation](https://plggpress.qmu.co.jp/en/sheets/).

You can also open related guides alongside this one. See [plgg](https://plgg.qmu.co.jp/) for the libraries, [plggmatic](https://plggmatic.qmu.co.jp/en/) for declaring application views, and [hrns](https://hrns.qmu.co.jp/en/) for the coding agent.
