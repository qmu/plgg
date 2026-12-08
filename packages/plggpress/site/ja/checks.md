# リンクとモデルの検証

`plggpress build` を実行すると、本文中の内部リンクが生成対象のページ一覧と照合され、`#` に続くアンカーに対応する見出しがリンク先に存在するかも検証されます。`unknown route` が報告されたらリンク元とリンク先のファイル名を、`unknown anchor` なら見出し文字列を確認してください。ファイルの書き出し前に検証を行うため、エラーが 1 件でもあれば出力先は更新されません。

外部 URL、`/404`、拡張子付きの静的ファイルはリンク検証の対象外です。下書きページをビルド対象から除外するには `srcExclude: ["/drafts/**"]` を、拡張子のないダウンロード用パスなどをリンク検証から除外するには `linkIgnore` を使います。`linkIgnore` のパターンは `base` を含む公開パスに合わせて指定します。

## 同じ種類のページに必須項目を設ける

たとえば備品台帳の各ページで、品名（`item`）と数量（`quantity`）を必須項目にする場合を考えます。次の定義を `site.config.ts` に追加し、デフォルトエクスポートの設定オブジェクトに `models` を含めます。パスのプレフィックスはルートの前方一致で判定されるため、ディレクトリ単位で適用するときは末尾の `/` まで記述します。

```ts
import { bindModel, contentModel, numberField, textField } from "plggpress";

const models = [bindModel("/inventory/", contentModel("Stock", [
  textField("item"), numberField("quantity"),
  textField("location", false),
]))];
```

`inventory/pencils.md` のフロントマター（先頭の YAML）に各項目を記述します。`location` は省略可能です。`quantity` に文字列を入れたり必須項目を省略したりすると、ビルド時に該当ページとエラー理由を表示して終了します。

```markdown
---
item: Pencils
quantity: 12
---

# Pencils
```

真偽値には `booleanField`、同じ型の配列には `listField`、ネストしたオブジェクトには `groupField` を使います。検証はモデルを割り当てたプレフィックス配下のページにのみ適用されます。コマンドラインからの実行方法は [CLI リファレンス](/cli/)も参照してください。
