# plgg-router

ブラウザー側でパスとクエリ文字列を扱う、純粋な関数の集まりです。`/users/:id` のようなパターンでパスを照合し、パラメーターとクエリを `Location` というデータにします。DOM や History API には触れないので、SSR や Node.js でも読み込めます。画面の遷移は `plgg-view` の `application` が受け持ちます。

## インストール

```sh
npm install plgg plgg-router
```

```plgg-flow
node Pattern at -208 80 label "パターン /users/:id"
node Compile at 16 80 label "compilePattern"
node Path at 216 0 label "パス /users/42"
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

上の二段（右上のパスと二段目のパターン）はパスの照合、三段目の左はクエリ文字列の読み取りです。二つの結果は `makeLocation` で右の列の一つの `Location` にまとまり、値はその下の `param` と `query` から `Option` で取り出します。

## 使い方

### パスを照合する

`compilePattern` でパターンをセグメントに分け、`matchSegments` で実際のパスと照合します。一致すれば、取り出したパラメーターが `Some` で返ります。末尾の `*name` は残りのパスをまとめて受け取ります。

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

### Location から値を読む

`makeLocation` は、パス、パラメーター、クエリをまとめた `Location` を作ります。`param` と `query` は、値を `Option` で返します。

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

`serializeQuery` は空の値を落とし、キーを並べ替えて書き出します。同じ状態からは、いつも同じ URL ができます。

### クエリを型付きの値にする

`queryStr`・`queryBool`・`queryEnum` は、クエリの一つの項目を型付きの値と行き来させます。既定値と同じ値は URL から省かれます。`writeField` で項目ごとの断片を作り、まとめて一つの辞書にします。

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

## 主な API

| 名前 | 説明 |
| --- | --- |
| `compilePattern` | `/users/:id` などのパターンを `Segment` の配列にする |
| `matchSegments` | パスを照合し、パラメーターを `Option` で返す |
| `Segment` | `Static`・`Param`・`Wildcard` のいずれか |
| `Location` / `makeLocation` | パス、パラメーター、クエリをまとめたデータ |
| `param` / `query` | `Location` から値を `Option` で読む |
| `parseQuery` | `?k=v&…` を辞書にする（パーセント符号をデコード） |
| `serializeQuery` | 辞書を `?k=v&…` に書き出す |
| `queryStr` / `queryInt` / `queryBool` / `queryEnum` | クエリ項目の型付きコーデック |
| `FieldCodec` / `QueryCodec` | コーデックの型 |
| `writeField` | 項目を辞書の断片にする |

## 注意

実験的なパッケージです。サーバー側のルーティングは `plgg-server` にあり、`Segment`・`:param`・`*wildcard` という同じ語彙を使いますが、互いに依存はしていません。

## 関連

- [plgg-view](/packages/plgg-view/)
- [plgg-server](/packages/plgg-server/)
- [plgg](/packages/plgg/)
