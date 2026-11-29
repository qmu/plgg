# plgg-router

Pure functions for client-side paths and query strings. It matches a path against a pattern such as `/users/:id` and turns the params and query into a `Location` value. It never touches the DOM or the History API, so it imports safely under SSR and Node.js. Navigation itself belongs to `plgg-view`'s `application`.

## Install

```sh
npm install plgg plgg-router
```

```plgg-flow
node Pattern at -208 80 label "pattern /users/:id"
node Compile at 16 80 label "compilePattern"
node Path at 216 0 label "path /users/42"
node Match at 216 80 label "matchSegments"
node Qs at -96 194 label "?tab=posts"
node Parse at 64 194 label "parseQuery"
node Loc at 216 194 label "Location"
node Read at 216 274 label "param / query"
node Opt at 216 354 label "Option<string>"
Pattern -> Compile
Compile -> Match
Path -> Match
Match -> Loc "Some(params)"
Qs -> Parse
Parse -> Loc
Loc -> Read step
Read -> Opt
```

The top two rows (the path at the top right and the pattern in the second row) match the path; the left of the third row reads the query string. `makeLocation` joins the two results into one `Location` in the right column, and `param` and `query` below it read values from it as an `Option`.

## Usage

### Matching a path

`compilePattern` splits a pattern into segments, and `matchSegments` matches a concrete path against them. On a match the captured params come back as `Some`. A trailing `*name` captures the rest of the path.

```ts
import assert from "node:assert/strict";
import { getOr, isNone, isSome } from "plgg";
import { compilePattern, matchSegments } from "plgg-router";

const user = compilePattern("/users/:id");
const hit = matchSegments(user, "/users/42");
assert.ok(isSome(hit));
assert.deepEqual(hit.content, { id: "42" });

assert.ok(isNone(matchSegments(user, "/posts/42")));

const files = compilePattern("/files/*path");
assert.deepEqual(
  getOr({})(matchSegments(files, "/files/a/b.txt")),
  { path: "a/b.txt" },
);
```

### Reading from a Location

`makeLocation` builds a `Location` from a path, params, and query. `param` and `query` return a value as an `Option`.

```ts
import assert from "node:assert/strict";
import { getOr, isNone, pipe } from "plgg";
import { makeLocation, param, parseQuery, query, serializeQuery
} from "plgg-router";

const loc = makeLocation(
  "/users/42",
  { id: "42" },
  parseQuery("?tab=posts&q=hello%20world"),
);

assert.equal(pipe(loc, param("id"), getOr("")), "42");
assert.equal(
  pipe(loc, query("q"), getOr("")),
  "hello world",
);
assert.ok(isNone(pipe(loc, query("page"))));

assert.equal(
  serializeQuery({ q: "plgg", tab: "" }),
  "?q=plgg",
);
```

`serializeQuery` drops empty values and sorts the keys, so the same state always yields the same URL.

### Typed query values

`queryStr`, `queryBool`, and `queryEnum` map one query field to a typed value and back. A value equal to the default is left out of the URL. `writeField` turns each field into a dictionary fragment that you spread into one dictionary.

```ts
import assert from "node:assert/strict";
import { fromNullable } from "plgg";
import { parseQuery, queryBool, queryEnum, queryStr, serializeQuery,
  writeField } from "plgg-router";

const q = queryStr("");
const status = queryEnum(["all", "open", "done"], "all");
const mine = queryBool(false);

const search = parseQuery("?status=done&mine=true");
const filter = {
  q: q.decode(fromNullable(search["q"])),
  status: status.decode(fromNullable(search["status"])),
  mine: mine.decode(fromNullable(search["mine"])),
};
assert.deepEqual(filter, {
  q: "",
  status: "done",
  mine: true,
});

const next: typeof filter = {
  ...filter,
  status: "all",
};
assert.equal(
  serializeQuery({
    ...writeField("q", q.encode(next.q)),
    ...writeField("status", status.encode(next.status)),
    ...writeField("mine", mine.encode(next.mine)),
  }),
  "?mine=true",
);
```

## Main API

| Name | Description |
| --- | --- |
| `compilePattern` | Compile a pattern such as `/users/:id` into `Segment`s |
| `matchSegments` | Match a path, returning params as an `Option` |
| `Segment` | `Static`, `Param`, or `Wildcard` |
| `Location` / `makeLocation` | Path, params, and query as data |
| `param` / `query` | Read a value from a `Location` as an `Option` |
| `parseQuery` | Parse `?k=v&…` into a dictionary (percent-decoded) |
| `serializeQuery` | Write a dictionary as `?k=v&…` |
| `queryStr` / `queryInt` / `queryBool` / `queryEnum` | Typed codecs for query fields |
| `FieldCodec` / `QueryCodec` | Codec types |
| `writeField` | Turn one field into a dictionary fragment |

## Notes

This package is experimental. Server-side routing lives in `plgg-server`; it uses the same vocabulary (`Segment`, `:param`, `*wildcard`), but neither package depends on the other.

## Related

- [plgg-view](/packages/plgg-view/)
- [plgg-server](/packages/plgg-server/)
- [plgg](/packages/plgg/)
