# plgg

plgg 本体です。他のパッケージはすべて、ここにある型と関数の上に作られています。依存するパッケージはありません。

```sh
npm install plgg
```

## 主な API

### 合成

| 名前 | 説明 |
| --- | --- |
| `pipe(x, f, g, …)` | 値を関数に順に通す |
| `flow(f, g, …)` | 関数をつないだ関数を作る |
| `cast(x, f, g, …)` | `Result` を返す関数を順に適用し、失敗で止まる |
| `proc(x, f, g, …)` | 値・`Result`・`Promise` を返す関数を順に適用し、失敗で止まる |
| `match(x)(…)` | タグやリテラルで網羅的に分岐する |
| `tryCatch(f)` | 例外を投げる関数を、`Result` を返す関数にする |

### Option

| 名前 | 説明 |
| --- | --- |
| `some(x)`・`none()` | `Option` を作る |
| `fromNullable(x)` | `null`/`undefined` を `None` に、それ以外を `Some` にする |
| `isSome`・`isNone` | どちらかを調べる |
| `mapOption(f)`・`chainOption(f)` | 値があるときだけ変換する・つなぐ |
| `matchOption(onNone, onSome)` | 両方の場合を扱う |
| `getOr(fallback)` | 空なら既定値を使う |
| `okOr(error)` | 空なら `Err` にする |

### Result

| 名前 | 説明 |
| --- | --- |
| `ok(x)`・`err(e)` | `Result` を作る |
| `isOk`・`isErr` | どちらかを調べる |
| `mapResult(f)`・`mapErr(f)` | 成功の値・失敗の値を変換する |
| `chainResult(f)` | 成功したときだけ次の処理をつなぐ |
| `matchResult(onErr, onOk)` | 両方の場合を扱う |
| `toOption` | 失敗を捨てて `Option` にする |
| `collectResults` | `Result` の配列を、配列の `Result` にする |

### 値の検証（キャスター）

| 名前 | 成功時の型 |
| --- | --- |
| `asSoftStr`・`asStr` | `string`・空でない文字列の `Str` |
| `asNum`・`asInt`・`asFloat`・`asBigInt` | 数 |
| `asBool` | 真偽値 |
| `asTime` | `Date` |
| `asBin` | バイト列 |
| `asAlphabet`・`asAlphanumeric`・`asCamelCase`・`asKebabCase`・`asSnakeCase`・`asPascalCase` | 決まった形の文字列 |
| `asObj`・`asDictOf(f)` | オブジェクト・値がすべて `f` を通る辞書 |
| `asVec`・`asVecOf(f)` | 配列・要素がすべて `f` を通る配列 |
| `forProp(key, f)`・`forOptionProp(key, f)` | プロパティを一つ検証する |
| `refine(pred, message)` | 条件を満たさなければ失敗にする |

### Box とタグ付きの値

| 名前 | 説明 |
| --- | --- |
| `box(tag)(content)` | `Box` を作る |
| `pattern(tag)(partial?)` | `match` で使うパターンを作る |
| `otherwise` | `match` で残りすべてに一致する |
| `hasTag`・`isBoxWithTag` | タグを調べる |

### JSON

| 名前 | 説明 |
| --- | --- |
| `decodeJson(text)` | JSON を読み、`Result<unknown, InvalidError>` を返す |
| `encodeJson(value)` | JSON の文字列にする |
| `toJsonReady`・`fromJsonReady` | `Option` や `Date` を含む値を、JSON にできる形と相互に変換する |

### エラー

| 名前 | 説明 |
| --- | --- |
| `InvalidError` | 検証の失敗。失敗の一覧を `sibling` に持つ |
| `Defect` | 予期しない失敗。`tryCatch` が捕まえた例外など |
| `printPlggError`・`plggErrorMessage` | エラーを読める文字列にする |

## 使い方

使い方は「概念」の各ページで説明しています。

- [型を先に定義する](/concepts/types/)
- [Option と Result](/concepts/option-result/)
- [pipe・cast・proc](/concepts/composition/)
- [match](/concepts/match/)
- [非同期処理](/concepts/async/)
