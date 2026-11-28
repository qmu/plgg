# Markdown の公開と更新

Markdown の見出しを改名すると、本文は正しく表示されても、その見出しを指していたリンクが切れます。記事単体を描画できたことと、公開するサイトとして整合していることは別々に確認が要ります。さらに公開後にブラウザーから記事を編集するなら、更新を保存する場所も必要です。

## 見出しを変えたときに切れるリンクを見つける

`plgg-md` は一つの原稿から本文、見出しの ID、リンクを取り出します。同じ見出しが二度出た場合は二つ目の ID に番号が付きます。次の例では二番目の見出しへのリンクを持つ原稿を一つ作り、見出しを一つ消す前後で `plggpress` の検査を実行します。

```ts
import assert from "node:assert/strict";
import { isErr, isOk } from "plgg";
import { renderMarkdown } from "plgg-md";
import { checkLinks, pageLinks } from "plggpress";

const checkEdition = (manual: string) => {
  const target = renderMarkdown(manual);
  const start = renderMarkdown(
    "[Returns](/manual/#returns-1)",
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
const afterEdit = checkEdition(
  "# Manual\n\n## Returns",
);
assert.ok(isErr(afterEdit));
const [failure] =
  afterEdit.content.content.broken;
assert.equal(failure?.source, "/");
assert.equal(failure?.href, "/manual/#returns-1");
```

修正するのは、リンクを持つ `/` の原稿です。ページが消えたなら診断は `unknown route`、ページが残り見出しだけが変わると `unknown anchor` です。別の節が同名になって意図しない見出しに飛ぶ場合は、ID 自体が存在するので検査を通ります。見出しを整理するときはリンクの文言と飛び先の内容も読み合わせます。

実際のビルドでは、コードの色分けを `plgg-highlight`、本文の描画を `plgg-md`、画面の枠とページの配置を plggpress が引き受けます。このガイドは `packages/guide` の `npm run build` で日本語を `dist/`、英語を `dist/en/` に書き出します。原稿では両言語とも同じ内部パスを書き、英語の出力時に `base` が付きます。生成し直したファイルを配信先に反映すると編集内容が読者に届きます。[原稿の検査とサイト設定](https://plggpress.qmu.co.jp/checks/)

## 編集内容をサーバーに保存する場合

ビルドで配るサイトでは、原稿ファイルを直す人と公開を担当する人が更新の順番を決められます。編集者がログインして下書きを開き、保存し、プレビューする場合は、書き出した HTML だけでは次のリクエストに編集内容を引き継げません。`plgg-cms` の編集画面では下書きを開くと最初の版が作られ、自動保存は下書きの ID を受け取ります。ID なしの自動保存には 400 が返ります。プレビューは Markdown を描画するだけなので、それだけでは保存の確認になりません。[編集・プレビューのテスト](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/editing/editorWeb.spec.ts)

保存できたのに公開内容が変わらないときは、下書きの状態を確認します。自動保存で増えるのは下書きの版です。提出後に Markdown を書き出す段階で、CMS は編集の基になったファイルのハッシュを現在のものと照合します。別の更新が先に入っていれば、下書きは `conflicted` になり、ファイルには書き込みません。このときに必要なのは再ログインではなく、先の変更と下書きを突き合わせることです。[原稿の更新が競合するケース](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/content/Editing/usecase/publishDraft.spec.ts)

編集が拒まれたら、まずどの段階かを確かめます。ログインは `plgg-auth` が扱い、CMS がセッションと権限を確認します。編集画面のテストでは、匿名の編集は 401、セッションがあっても CSRF の確認を通らない編集は 403 です。ツール経由の編集では、`plgg-mcp` がツール名と引数を受け付け、書き込みを認めるかは CMS 側で調べます。書き込み権限のない呼び出しには JSON-RPC のエラーが返るので、HTTP のステータスだけでは更新を確認できません。[CMS のツール書き込み判定](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/packages/plgg-cms/src/mcp/mcpAuth.ts)
