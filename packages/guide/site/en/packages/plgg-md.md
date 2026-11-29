# plgg-md

A parser that turns Markdown into typed data. It parses frontmatter and body into a tree of `Box` unions and renders that tree to [plgg-view](/packages/plgg-view/) `Html`. Failures come back as a `Result`, never a throw. [plggpress](/packages/plggpress/) uses it for all Markdown processing.

```plgg-flow
node Src at -190 -150 label "Markdown source"
node Fm at 230 -150 label "Frontmatter (YAML)"
node Blk at -190 -50 label "parseBlocks"
node Tree at -190 50 label "Block tree"
node Hl at 0 150 label "Highlighter"
node Rnd at 0 50 label "Render"
node Doc at 250 50 label "MarkdownDoc"
Src -> Fm
Src -> Blk "body"
Blk -> Tree
Tree -> Rnd
Hl -> Rnd "code"
Fm -> Doc "frontmatter"
Rnd -> Doc "body Html"
```

The source splits into frontmatter and body. The body becomes a `Block` tree, rendered to `Html` with code blocks passed through the `Highlighter`, and joins the frontmatter in one `MarkdownDoc`.

## Install

```sh
npm install plgg plgg-view plgg-md
```

## Usage

### Rendering to HTML

`renderMarkdown` returns a `MarkdownDoc` holding the frontmatter, the body as `Html`, the headings and the links. For an HTML string, use plgg-view's `renderToString`.

```ts
import assert from "node:assert/strict";
import { getOr, pipe } from "plgg";
import { renderToString } from "plgg-view";
import { renderMarkdown } from "plgg-md";

const source = [
  "---",
  "description: A short page",
  "---",
  "# Hello",
  "",
  "Some **bold** text and a [link](/about/).",
].join("\n");

const doc = renderMarkdown(source);
assert.ok(doc.isOk());

assert.equal(
  pipe(doc.content.firstHeading, getOr("")),
  "Hello",
);
assert.equal(
  pipe(doc.content.frontmatter.description, getOr("")),
  "A short page",
);
assert.deepEqual(doc.content.links, ["/about/"]);
assert.deepEqual(doc.content.slugs, ["hello"]);

const html = renderToString(doc.content.body);
assert.match(html, /<strong>bold<\/strong>/);
```

### Working with the tree

`parseBlocks` turns the body into an array of blocks. Each block is a `Box`, so you handle each kind with predicates such as `isHeading`, or with `match`.

```ts
import assert from "node:assert/strict";
import { isHeading, parseBlocks } from "plgg-md";

const blocks = parseBlocks(
  "# Title\n\nA paragraph.\n\n## Section\n",
);
assert.ok(blocks.isOk());

const headings = blocks.content.filter(isHeading);
assert.equal(blocks.content.length, 3);
assert.equal(headings.length, 2);
```

### Reading only the frontmatter

Frontmatter is parsed as a deliberately bounded YAML subset, nested at most one level deep. Input outside the subset is an `Err`.

```ts
import assert from "node:assert/strict";
import { parseFrontmatter } from "plgg-md";

const ok = parseFrontmatter(
  "---\nlayout: home\ntags: [a, b]\n---\nbody\n",
);
assert.ok(ok.isOk());

const nested = parseFrontmatter(
  "---\nhead: [[meta, x]]\n---\nbody\n",
);
assert.ok(nested.isErr());
```

## Main API

| Name | Description |
| --- | --- |
| `renderMarkdown(source)` | Renders Markdown to a `MarkdownDoc`, with no highlighting and links left as written. |
| `renderMarkdownWith(highlighter, resolveLink)` | Renders with a custom highlighter and link resolver. |
| `renderMarkdownWithOptions(options)` | Renders with a full option set built by `renderOptions`. |
| `parseBlocks(source)` | Parses the body into a block tree. |
| `parseFrontmatter(source)` | Splits off and parses the frontmatter. |
| `parseYamlSubset(text)` | Parses the YAML subset used by frontmatter. |
| `mdToHtml(options)` | Renders an array of blocks to `Html`. |
| `renderInline` | Renders inline nodes to `Html`. |
| `isHeading` / `isPara` / `isCodeFence` / `isTable` and others | Test the kind of a block or inline node. |
| `Highlighter` / `plainHighlighter` | The code-block rendering seam and its non-highlighting default. |
| `LinkResolver` / `identityResolver` | The link-rewriting seam and its no-op default. |
| `githubSlugify` / `slugify` | Build anchor names from headings. |
| `MarkdownDoc` | The result: `frontmatter`, `firstHeading`, `body`, `links`, `slugs`, `headings`. |

## Notes

Experimental. It supports the Markdown subset plggpress uses. Frontmatter YAML nests one level at most; `[[a]]` or `{a: [b]}` are refused. Write list-of-list metadata, such as VitePress's `head:`, as named scalars instead.

## Related

- [plgg-highlight](/packages/plgg-highlight/)
- [plgg-view](/packages/plgg-view/)
- [plggpress](/packages/plggpress/)
