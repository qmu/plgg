# plgg-ir-language

静的に検査される小さな言語（方言）を組み立てるための枠組みです。意味型、演算子、スコープ、二段階の解析、略記の展開、正規化をまとめて提供します。独自の閉じた語彙を持つ IR を作るときに使います。

`plgg-ir` ファミリーの中では中間の層です。[plgg-ir-syntax](/packages/plgg-ir-syntax/) が作る S 式の木を入力にとり、その上で型とスコープを検査します。ただし具体的な語彙は持ちません。`entity` や `view` は [plgg-ir-manifest](/packages/plgg-ir-manifest/)、`主張` や `フレーム` は [plgg-ir-thesis](/packages/plgg-ir-thesis/)、`node` や `edge` は [plgg-ir-diagram](/packages/plgg-ir-diagram/) が、このパッケージの `Dialect` として定義しています。

```text
plgg-ir-syntax ── plgg-ir-language ─┬─ plgg-ir-manifest
                                    ├─ plgg-ir-thesis
                                    └─ plgg-ir-diagram
```

> 実験的なパッケージです。API は変わる可能性があります。

```plgg-flow
node Trees at -190 -150 label "S 式の木"
node Expand at 100 -150 label "略記の展開"
node Dialect at -190 -50 label "Dialect（語彙）"
node Declare at 100 -50 label "declare（1 段目）"
node Scope at 100 50 label "ルートのスコープ"
node Analyze at -190 50 label "analyze（2 段目）"
node Norm at 40 160 label "正規化"
node Diag at -190 160 label "SemDiagnostic"
node Out at 216 160 label "正準 IR"
Trees -> Expand
Expand -> Declare
Dialect -> Declare "FormDef"
Dialect -> Analyze "演算子"
Declare -> Scope "束縛"
Scope -> Analyze
Analyze -> Norm
Norm -> Out
Analyze -> Diag "型の誤り"
```

木から declare、analyze、正規化へ下る流れがこのパッケージの仕事です。左の Dialect だけが方言ごとに替わり、2 段に分けた解析と正規化はどの方言でも共通です。

## インストール

```sh
npm install plgg plgg-ir-syntax plgg-ir-language
```

## 使い方

### 小さな方言を定義する

次の例は 2 つのフォームを持つ方言です。`(def 名前 型)` は型付きの名前を宣言し、`(check 式)` は式が真偽値になることを検査します。演算子は `>=` だけです。

フォームの解析は二段階です。`declare`（1 段目）でルートスコープに束縛を足し、`analyze`（2 段目）で完全なスコープを使って検査します。そのため、宣言より前に名前を参照できます。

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

`compileSource(language)` は `parse → expand → analyze → normalize → 正規形の印字` を通します。どの段階の診断も 1 つのリストにまとまり、例外は投げません。

```ts
import assert from "node:assert/strict";
import { compileToy } from "./plgg-ir-language-toy.ts";

// check が後ろの def を参照しても通る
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

`user-id` のような名目型は、保存形式が同じでも別の型として扱われます。演算子の型規則は `fixedSignature` が検査し、期待した型と実際の型を診断に含めます。

## 主な API

| 名前 | 説明 |
| --- | --- |
| `compileSource(language)(source)` | パース、展開、解析、正規化、正規形の印字を通す入口です。 |
| `Dialect<N>` / `Language<N>` | フォーム、演算子、展開器、正規化規則の登録表。 |
| `compose(...dialects)` | 方言を合成します。名前の衝突はエラーになります。 |
| `mapDialect(f)` | 方言のノード型を、合成先の広いノード型に持ち上げます。 |
| `FormDef<N>` / `declaresNothing` | フォームの定義（`declare` と `analyze`）。 |
| `defineOperator` / `fixedSignature` | 演算子と、固定シグネチャの型規則。 |
| `SemType` / `nominalType` / `paramType` / `integerType` など | 意味型。`isAssignable` は `integer` → `decimal` だけを広げます。 |
| `binding` / `lookup` / `lookupValue` / `mergeBindings` | 種類付きの束縛とスコープ。 |
| `checkExprOf(language)` | リテラル、参照、演算子適用の型検査。 |
| `analyzeSexps` / `expandSexps` / `normalizeSexps` / `canonicalText` | パイプラインの各段階。 |
| `SemDiagnostic` / `semError` / `semMismatch` / `fromSyntaxDiagnostic` | 意味診断の型と作成関数。 |

## 関連

- [plgg-ir-syntax](/packages/plgg-ir-syntax/)
- [plgg-ir-manifest](/packages/plgg-ir-manifest/)
- [plgg-ir-thesis](/packages/plgg-ir-thesis/)
- [plgg-ir-diagram](/packages/plgg-ir-diagram/)
