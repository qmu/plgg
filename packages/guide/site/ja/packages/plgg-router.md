# plgg-router

ブラウザー側で URL パスとクエリ文字列を扱う純粋関数群です。`/users/:id` のようなパターンでパスを照合し、抽出したパラメーターとクエリを `Location` というデータにまとめます。DOM や History API には直接触れないため、SSR や Node.js 上でも動作します。画面遷移の制御自体は `plgg-view` の `application` が担います。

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

パターンを `compilePattern` で分割して `matchSegments` で実際のパスと照合し、クエリ文字列は `parseQuery` で辞書に変換します。両方の結果を `makeLocation` で 1 つの `Location` にまとめ、`param` や `query` から `Option<string>` として安全に取り出します。

## 使い方

### パスを照合する

`compilePattern` でパターンをセグメント配列に変換し、`matchSegments` で実際のパスと照合します。一致すれば抽出したパラメーターが `Some` で返ります。末尾の `*name` は残りのパス全体をまとめて受け取ります。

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

`makeLocation` はパス、パラメーター、クエリをまとめた `Location` を作ります。`param` と `query` はそれぞれ値を `Option` で返します。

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

`serializeQuery` は空文字の項目を除外し、キーを辞書順に並べ替えて出力します。同じ状態からは常に同じ URL 文字列が得られます。

### クエリを型付きの値にする

`queryStr`・`queryBool`・`queryEnum` などは、クエリの各項目を型付きの値と相互に変換します。既定値と同じ値はシリアライズ時に URL から省略されます。`writeField` で項目ごとのオブジェクト断片を作り、1 つの辞書にまとめて `serializeQuery` に渡します。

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
| `compilePattern` | `/users/:id` などのパターンを `Segment` 配列に変換 |
| `matchSegments` | パスを照合し、抽出したパラメーターを `Option` として取得 |
| `Segment` | パスセグメントを表すユニオン型（`Static`・`Param`・`Wildcard`） |
| `Location` / `makeLocation` | パス・パラメーター・クエリを保持するデータ型と作成関数 |
| `param` / `query` | `Location` から各値を `Option` で取得 |
| `parseQuery` | `?k=v&…` をパーセントデコード済みの辞書に変換 |
| `serializeQuery` | 辞書を正規化された `?k=v&…` にシリアライズ |
| `queryStr` / `queryInt` / `queryBool` / `queryEnum` | クエリ項目の型付きコーデック |
| `FieldCodec` / `QueryCodec` | クエリコーデックの型 |
| `writeField` | エンコード結果を辞書断片に変換 |

## 注意

実験的なパッケージです。サーバーサイドのルーティングは `plgg-server` にあり、`Segment`・`:param`・`*wildcard` という同じ語彙を持ちますが、パッケージ間の依存はありません。

## 関連

- [plgg-view](/packages/plgg-view/)
- [plgg-server](/packages/plgg-server/)
- [plgg](/packages/plgg/)
