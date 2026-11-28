# Markdown の公開と更新

見出しを一つ消したとき、その記事は正しく表示されても、別の記事から張ったリンクが切れることがあります。リンク元の原稿を特定し、見出しに合わせて直してからビルドします。ブラウザーで編集した下書きを公開する場合は、その前に、保存した版が原稿ファイルに書き出されたかも確かめます。

## 見出しを変えたときに切れるリンクを見つける

`plgg-md` は一つの原稿から本文、見出しの ID、リンクを取り出します。同じ見出しが二度出た場合は二つ目の ID に番号が付きます。次の例では二番目の見出しへのリンクを持つ原稿を一つ作り、見出しを一つ消す前後で `plggpress` の検査を実行します。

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

診断の `source` を開くと、リンクを書いた `/` の原稿が見つかります。残した節がリンク先でよければ、末尾を `#returns` に直します。最後の検査で修正を確かめられます。ページが消えたなら診断は `unknown route`、ページが残り見出しだけが変わると `unknown anchor` です。別の節が同名になって意図しない見出しに飛ぶ場合は、ID 自体が存在するので検査を通ります。見出しを整理するときはリンクの文言と飛び先の内容も読み合わせます。

実際のビルドでは、コードの色分けを `plgg-highlight`、本文の描画を `plgg-md`、画面の枠とページの配置を plggpress が引き受けます。このガイドは `packages/guide` の `npm run build` で日本語を `dist/`、英語を `dist/en/` に書き出します。原稿では両言語とも同じ内部パスを書き、英語の出力時に `base` が付きます。生成し直したファイルを配信先に反映すると編集内容が読者に届きます。[原稿の検査とサイト設定](https://plggpress.qmu.co.jp/checks/)

## 下書きを保存しても原稿が変わらないとき

`plgg-cms` で編集画面を開くとフォームが表示されます。「Save draft」を押すと `open` のリクエストが送られ、下書きとその最初の版ができます。自動保存では、その下書きの ID を送ります。ID なしの自動保存には 400 が返ります。プレビューは Markdown を描画するだけなので、それだけでは保存の確認になりません。[編集・プレビューのテスト](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/editing/editorWeb.spec.ts)

自動保存で増えるのは下書きの版です。提出した版を原稿ファイルに書き出すときに、CMS は編集開始時のハッシュと現在のファイルのハッシュを照合します。[原稿の更新が競合するケース](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/content/Editing/usecase/publishDraft.spec.ts)

新規記事を編集画面から作ると、元ファイルのハッシュは `None` です。公開までに同じパスにファイルができれば競合します。既存記事を扱う次の例では、`openDraft` に元のハッシュ `v1` を渡します。メモリー上の SQLite に最新版を保存して提出し、公開直前に読み取るハッシュだけを変えてみます。書き出し先は Map なので、書いたパスと本文をその場で確かめられます。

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

競合も `Ok` で返るため、結果の中身まで確認します。`exported` なら次は静的サイトのビルドと配信です。`conflicted` なら現在の原稿を読み直し、その版を基にした新しい下書きに双方の変更をまとめて提出します。古いハッシュのまま再送すると同じ競合になります。

編集が拒まれたら、応答を確かめます。ログインは `plgg-auth` が扱い、CMS がセッションと権限を確認します。編集画面のテストでは、匿名の編集は 401、セッションがあっても CSRF の確認を通らない編集は 403 です。ツール経由の編集では、`plgg-mcp` がツール名と引数を受け付け、書き込みを認めるかは CMS 側で調べます。書き込み権限のない呼び出しには JSON-RPC のエラーが返るので、HTTP のステータスだけでは更新を確認できません。[CMS のツール書き込み判定](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/mcp/mcpAuth.ts)
