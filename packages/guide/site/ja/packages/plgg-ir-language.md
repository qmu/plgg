# plgg-ir-language

静的検査を備えた小言語（方言）を構築するためのフレームワークです。意味型、演算子シグネチャ、スコープ解決、2 段階の解析パス、略記の展開、正規化パイプラインを提供します。閉じた語彙を持つ独自の IR を定義するときに使います。

`plgg-ir` ファミリーの中間層に位置し、[plgg-ir-syntax](/packages/plgg-ir-syntax/) が出力する S 式の構文木を受け取って型とスコープを検査します。このパッケージ自体は具体的な語彙を持たず、`entity` や `view` は [plgg-ir-manifest](/packages/plgg-ir-manifest/)、`主張` や `フレーム` は [plgg-ir-thesis](/packages/plgg-ir-thesis/)、`node` や `edge` は [plgg-ir-diagram](/packages/plgg-ir-diagram/) がそれぞれ `Dialect` として定義しています。

```text
plgg-ir-syntax ── plgg-ir-language ─┬─ plgg-ir-manifest
                                    ├─ plgg-ir-thesis
                                    └─ plgg-ir-diagram
```

```plgg-flow
node Trees at -190 -150 label "S 式の構文木"
node Expand at 100 -150 label "略記の展開"
node Dialect at -190 -50 label "Dialect（語彙定義）"
node Declare at 100 -50 label "declare（1 段目）"
node Scope at 100 50 label "ルートスコープ"
node Analyze at -190 50 label "analyze（2 段目）"
node Norm at 40 160 label "正規化"
node Diag at -190 160 label "SemDiagnostic"
node Out at 216 160 label "正規形 IR"
Trees -> Expand
Expand -> Declare
Dialect -> Declare "FormDef"
Dialect -> Analyze "演算子"
Declare -> Scope "束縛"
Scope -> Analyze
Analyze -> Norm
Norm -> Out
Analyze -> Diag "型エラーなど"
```

S 式の構文木に対して略記の展開、`declare`、`analyze`、正規化を順に実行して正規形 IR を出力します。方言ごとに差し替えるのは `Dialect`（フォームや演算子の定義）だけで、2 段階の解析パイプラインと正規化処理はすべての方言で共通です。

## インストール

```sh
npm install plgg plgg-ir-syntax plgg-ir-language
```

## 使い方

### 小さな方言を定義する

以下の例では 2 つのフォームを持つ方言を定義します。`(def 名前 型)` は型付きの識別子を宣言し、`(check 式)` は式が真偽値型になることを検査します。演算子は `>=` のみです。

フォーム解析は 2 段階で進みます。1 段目の `declare` でルートスコープに名前と型の束縛を集め、2 段目の `analyze` で完成したスコープを使って本体を検査します。これにより、宣言より前に書かれたフォームからも後ろの宣言を参照できます。

### `plgg-ir-language-toy.ts`

```ts
import { err, ok, some } from "plgg";
import { isSymbolExp, type ListExp } from "plgg-ir-syntax";
import { binding, booleanType, compileSource, declaresNothing,
  defineOperator, fixedSignature, formatSemType, integerType,
  isAssignable, nominalType, semError, typedExprType, type FormDef,
  type Language } from "plgg-ir-language";

export type ToyNode = Readonly<{
  form: string;
}>;

const symbolNames = (form: ListExp) =>
  form.content.items
    .filter(isSymbolExp)
    .map((s) => s.content);

const defForm: FormDef<ToyNode> = {
  name: "def",
  declare: (form) => {
    const [, name, type] = symbolNames(form);
    return name && type
      ? ok([
          binding(
            "value",
            name.name,
            some(
              type.name === "integer"
                ? integerType
                : nominalType(type.name),
            ),
            name.range,
          ),
        ])
      : err([
          semError(
            "toy.bad-def",
            "(def <name> <type>) が必要です",
            form.content.range,
          ),
        ]);
  },
  analyze: () => ok({ form: "def" }),
};

const checkForm: FormDef<ToyNode> = {
  name: "check",
  declare: declaresNothing,
  analyze: (form, ctx) => {
    const exp = form.content.items[1];
    if (exp === undefined)
      return err([
        semError(
          "toy.bad-check",
          "式が必要です",
          form.content.range,
        ),
      ]);
    const checked = ctx.checkExpr(exp, ctx.scope);
    if (checked.__tag === "Err") return checked;
    const type = typedExprType(checked.content);
    return isAssignable(booleanType)(type)
      ? ok({ form: "check" })
      : err([
          semError(
            "toy.not-boolean",
            `boolean が必要ですが ${formatSemType(type)} です`,
            form.content.range,
          ),
        ]);
  },
};

export const toyLanguage: Language<ToyNode> = {
  forms: [defForm, checkForm],
  operators: [
    defineOperator(
      ">=",
      fixedSignature(
        [integerType, integerType],
        booleanType,
      ),
    ),
  ],
  expanders: [],
  normalizers: [],
};

export const compileToy =
  compileSource(toyLanguage);
```

### パイプラインで検査する

`compileSource(language)` は、構文解析 → 略記展開 → 意味解析 → 正規化 → 正規形テキスト出力までを一括で実行します。いずれの段階で発生した診断も 1 つの配列に集約されます。

```ts
import assert from "node:assert/strict";
import { compileToy } from "./plgg-ir-language-toy.ts";

// check が後続の def を前方参照しても通過する
const good = compileToy(
  "(check (>= age 18)) (def age integer)",
);
assert.equal(good.__tag, "Ok");
if (good.__tag === "Ok") {
  assert.equal(good.content.nodes.length, 2);
  assert.equal(
    good.content.canonical,
    "(check\n  (>= age 18))\n\n(def age integer)",
  );
}

// 名目型 user-id は integer に代入できない
const bad = compileToy(
  "(def owner user-id) (check (>= owner 1))",
);
assert.equal(bad.__tag, "Err");
if (bad.__tag === "Err") {
  assert.deepEqual(
    bad.content.map((d) => d.code),
    ["language.type-mismatch"],
  );
  assert.equal(
    bad.content[0]?.message,
    "operand 1: expected integer but found user-id",
  );
}
```

`user-id` のような名目型（nominal type）は、実行時の表現が同じであっても他の型とは区別されます。演算子の引数型は `fixedSignature` によって検査され、期待された型と実際の型が診断メッセージに記録されます。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `compileSource(language)(source)` | 構文解析・展開・意味解析・正規化・正規形テキスト出力を一括実行するパイプライン関数 |
| `Dialect<N>` / `Language<N>` | フォーム・演算子・展開器・正規化規則の定義レジストリ |
| `compose(...dialects)` | 複数の方言を合成（フォーム名や演算子名の重複はエラー） |
| `mapDialect(f)` | 方言のノード型を合成先のユニオン型へ変換 |
| `FormDef<N>` / `declaresNothing` | フォーム定義（`declare` と `analyze`）と束縛なしのヘルパー |
| `defineOperator` / `fixedSignature` | 演算子定義と固定引数シグネチャによる型検査規則 |
| `SemType` / `nominalType` / `paramType` / `integerType` など | 意味型の表現（`isAssignable` は `integer` から `decimal` への拡大変換のみ許可） |
| `binding` / `lookup` / `lookupValue` / `mergeBindings` | 種別付きの識別子束縛とスコープ操作 |
| `checkExprOf(language)` | リテラル・変数参照・演算子適用の型検査関数 |
| `analyzeSexps` / `expandSexps` / `normalizeSexps` / `canonicalText` | パイプラインを構成する個別ステージ関数 |
| `SemDiagnostic` / `semError` / `semMismatch` / `fromSyntaxDiagnostic` | 意味診断の型とコンストラクター |

## 注意

実験的なパッケージです。公開 API は変更されることがあります。

## 関連

- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plgg-ir-diagram](/packages/plgg-ir-diagram/)
