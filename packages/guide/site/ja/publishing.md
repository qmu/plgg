# Markdown の原稿を更新して公開する

記事から見出しを一つ消すと、その記事は正しく表示されていても、別の記事からその見出しに張ったリンクは切れてしまいます。ビルドの前に、どの原稿にリンクがあるかを調べ、読者を案内したい節に合わせて書き直します。ブラウザーで下書きを編集した場合は、公開したい版の本文が原稿ファイルに書き出されているかも確かめます。

## 見出しを変えたときに切れるリンクを見つける

`plgg-md` は一つの Markdown 原稿から本文、見出しの ID、リンクを取り出します。同じ見出しが二つあれば、二つ目の ID に番号を付けて区別します。次の例では `/manual/` に `Returns` という見出しを二つ置き、別のページから二つ目の `#returns-1` にリンクを張ります。見出しを一つ消すとこのリンクがどうなるか、編集の前後で `plggpress` のリンク検査を実行します。

```ts
import assert from "node:assert/strict";
import { isErr, isOk } from "plgg";
import { renderMarkdown } from "plgg-md";
import { checkLinks, pageLinks } from "plggpress";

const checkEdition = (manual: string, anchor = "returns-1") => {
  const target = renderMarkdown(manual);
  const start = renderMarkdown(
    `[Returns](/manual/#${anchor})`,
  );
  assert.ok(isOk(start));
  assert.ok(isOk(target));
  return checkLinks("/")([
    pageLinks(
      "/",
      start.content.slugs,
      start.content.links,
    ),
    pageLinks(
      "/manual/",
      target.content.slugs,
      target.content.links,
    ),
  ]);
};

const twice =
  "# Manual\n\n## Returns\n\n## Returns";
assert.ok(isOk(checkEdition(twice)));
const revised = "# Manual\n\n## Returns";
const afterEdit = checkEdition(revised);
assert.ok(isErr(afterEdit));
const [failure] =
  afterEdit.content.content.broken;
assert.equal(failure?.source, "/");
assert.equal(failure?.href, "/manual/#returns-1");
assert.equal(failure?.reason, "unknown anchor #returns-1 on /manual/");
assert.ok(isOk(checkEdition(revised, "returns")));
```

リンクが切れたら、診断の `source` を見ると、どのページにそのリンクがあるか分かります。この例なら `/` の原稿を開きます。読者を案内したいのが `/manual/` に残したほうの節なら、リンク末尾の `#returns-1` を `#returns` に書き換えます。例の最後でもう一度検査すると、修正したリンクは通ります。

ページそのものが見つからないときの診断は `unknown route`、ページはあっても指定した見出しが見つからないときは `unknown anchor` です。たまたま同名の見出しが残っていると、別の節に飛んでしまうリンクでも検査を通ります。見出しを整理したあとは、リンクの文言と実際に開く節の内容も見比べてください。

サイトをビルドするときは、`plgg-highlight` がコードを色分けし、`plgg-md` が Markdown を本文に変換し、plggpress が画面の枠を付けて各ページを配置します。このガイドでは `packages/guide` で `npm run build` を実行すると、日本語版は `dist/`、英語版は `dist/en/` に生成されます。原稿には日英とも同じ内部パスを書けます。英語版の出力時に、設定の `base` がパスの先頭に付くからです。生成したファイルを配信先に反映すれば、読者にも更新した記事が表示されます。[plggpress のリンク検査とサイト設定](https://plggpress.qmu.co.jp/checks/)

## CMS に保存した下書きが原稿に反映されないとき

`plgg-cms` の編集画面を開くと、まずフォームが表示されます。「Save draft」を押した時点で `open` リクエストが送られ、下書きとその最初の版が作られます。以後の自動保存では下書きの ID も送ります。ID を付け忘れると応答のステータスは 400 です。プレビューは入力した Markdown を表示するだけなので、本文が見えていても下書きが保存されたかどうかは分かりません。[編集フォームとプレビューのテスト](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/editing/editorWeb.spec.ts)

自動保存するたびに、CMS は同じ下書きに新しい版を追加します。原稿ファイルが変わるのは、提出した版をそこに書き出したときです。書き出す前に、CMS は編集を始めたときのファイルのハッシュを現在のハッシュと照合し、その間に別の変更が入っていないかを調べます。[別の変更と競合したときのテスト](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/content/Editing/usecase/publishDraft.spec.ts)

新しい記事を編集画面から作ると、元のファイルがないのでハッシュは `None` です。公開するまでに誰かが同じパスにファイルを作ると競合します。次の例では既存の記事 `manual.md` を編集します。`openDraft` に元のハッシュ `v1` を渡し、メモリー上の SQLite に下書きの最新版を保存して提出します。

公開直前のファイルのハッシュが元の `v1` と同じ場合と、`v2` に変わっている場合で、書き出される内容を比べてみましょう。テストではファイルに書き込む関数がパスと本文を `Map` に記録するので、競合したときに何も書き込んでいないことまで確かめられます。

```ts
import assert from "node:assert/strict";
import { ok, some } from "plgg";
import {
  autosave, openDraft, openDraftStore, publishDraft, submitDraft,
} from "plgg-cms";

const db = await openDraftStore(":memory:");
assert.ok(db.isOk());
const clock = () => 1000;
const exportAt = async (hash: string) => {
  const opened = await openDraft(db.content, clock)(
    "manual.md", "editor", some("v1"), "# First",
  );
  assert.ok(opened.isOk());
  const id = opened.content.id;
  const saved = await autosave(db.content, clock)(id, "editor", "# Revised");
  assert.ok(saved.isOk());
  const submitted = await submitDraft(db.content, clock)(id, "editor");
  assert.ok(submitted.isOk());

  const files = new Map<string, string>();
  const result = await publishDraft(db.content, {
    currentHash: async () => some(hash),
    writeSource: async (path, body) => {
      files.set(path, body);
      return ok(null);
    },
  }, clock)(id);
  assert.ok(result.isOk());
  return { outcome: result.content, writes: [...files] };
};

assert.deepEqual(await exportAt("v1"), {
  outcome: "exported", writes: [["manual.md", "# Revised"]],
});
assert.deepEqual(await exportAt("v2"), {
  outcome: "conflicted", writes: [],
});
```

競合した場合にも `publishDraft` は `Ok` を返すので、中身を読んで次の操作を決めます。`exported` なら、原稿に新しい本文が入っています。静的サイトをビルドして配信してください。`conflicted` なら、まず現在の原稿を読み直します。その版から新しい下書きを作り、双方の変更をまとめてから提出します。古いハッシュのまま送り直すと、また同じ競合が起きます。

### 編集する権限があるかを確かめる

編集を拒否されたときは、ブラウザーのフォームから編集したのか、ツールから編集したのかによって、確かめる応答が違います。ログインは `plgg-auth` が担当し、CMS がセッションと編集権限を確かめます。編集画面のテストでは、ログインせずに編集すると 401 が返ります。セッションがあっても、リクエストが CSRF の検査を通らなければ 403 です。

ツール経由で編集するときは、`plgg-mcp` がツール名と引数を受け取り、CMS がその呼び出しに書き込みを許すか判断します。書き込み権限が足りないときは JSON-RPC のエラーが返ります。更新できたかどうかは、HTTP のステータスだけで判断せず、JSON-RPC の応答も読んで確かめてください。[CMS がツールからの書き込みを許可する条件](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/mcp/mcpAuth.ts)
