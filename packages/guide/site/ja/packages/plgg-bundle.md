# plgg-bundle

TypeScript パッケージをビルドするためのバンドラーです。ライブラリ向けには ESM と CommonJS の両方およびファイル単位の型宣言（`.d.ts`）を出力し、ブラウザーアプリケーション向けには依存パッケージを含めた 1 つの ESM バンドルを生成します。自動リロード付きの開発サーバーも備えており、外部依存はプロジェクトの `typescript` のみです。

```plgg-flow
node Cfg at -224 0 label "bundle.config.ts"
node Tgt at -224 90 label "target"
node Dev at 0 0 label "plgg-bundle dev"
node Lib at 0 90 label "library"
node Cli at 0 180 label "cli"
node App at 0 270 label "app"
node Reload at 224 0 label "SSE で自動リロード"
node LibOut at 224 90 label "ESM・CJS と .d.ts"
node One at 224 225 label "単一の ESM"
Cfg -> Tgt
Cfg -> Dev
Dev -> Reload
Tgt -> Lib
Tgt -> Cli
Tgt -> App
Lib -> LibOut
Cli -> One
App -> One
```

1 つの設定ファイルの `target` で出力形式を切り替えます。`library` は ESM / CJS の 2 形式と型宣言を出力し、`app` と `cli` は単一の ESM ファイルにまとめます。`dev` セクションを記述すると、同じ設定ファイルで開発サーバーも起動できます。

## インストール

```sh
npm install -D plgg-bundle typescript
```

## 設定を書く

パッケージ直下に `bundle.config.ts` を配置し、設定オブジェクトを `export default` します。

```ts
export default {
  root: import.meta.dirname,
  rootDir: "src",
  outDir: "dist",
  entries: [{ name: "index", input: "index.ts" }],
  formats: ["es", "cjs"],
  fileNamePattern: "[name].[format].js",
  alias: {
    prefix: "my-lib",
    srcRoot: "src",
  },
};
```

この設定では `src/index.ts` から `dist/index.es.js`・`dist/index.cjs.js` と、`dist` 配下の `.d.ts` を出力します。`alias` は、パッケージ内部で自パッケージ名を使ったインポート（`my-lib/Parse/run` など）を `src` 配下へ解決するための指定です。

外部依存（バンドルに含めず実行時に解決するパッケージ）を設定ファイルに列挙する必要はありません。`package.json` の依存関係および `node:` プレフィックス付きの組み込みモジュールが自動的に外部扱いになります。

## ビルドする

パッケージのディレクトリで実行します。

```sh
npx plgg-bundle              # ./bundle.config.ts を読み込む
npx plgg-bundle my.config.ts # 別の設定ファイルを指定する
```

通常は `package.json` の `build` スクリプトに登録して使います。

```json
{
  "scripts": {
    "build": "plgg-bundle"
  }
}
```

## 出力ターゲット

`target` でビルド種別を選択します。省略時の既定値は `"library"` です。

| `target` | 出力内容 | 依存パッケージの扱い |
| --- | --- | --- |
| `"library"` | エントリーポイントごとの ESM・CommonJS とファイルごとの `.d.ts` | `package.json` の依存と `node:*` を外部化 |
| `"app"` | ブラウザー向けの単一 ESM | すべてバンドルに同梱（外部化は `node:*` のみ） |
| `"cli"` | Node.js 向けの単一 ESM | `package.json` の依存と `node:*` を外部化 |

## 開発サーバー

設定に `dev` を追加すると、`plgg-bundle dev` で開発サーバーを起動できます。ファイル変更を検知するとプロセスを再起動せずにアプリケーションモジュールを再読み込みし、Server-Sent Events（SSE）でブラウザーを自動リロードします。

```json
{
  "dev": {
    "entry": "devEntry.ts",
    "port": 51820,
    "watch": ["src"],
    "allowedHosts": ["localhost", "my-app.example.dev"]
  }
}
```

```sh
npx plgg-bundle dev
```

`entry` で指定したモジュールは、`Request` を受け取って `Response` を返すハンドラーのファクトリー関数（`FetchFactory`）を `export default` します。

```ts
import assert from "node:assert/strict";

const factory = () => async (request: Request) =>
  new Response(`hello from ${new URL(request.url).pathname}`, {
    headers: { "content-type": "text/plain" },
  });

const fetch = factory();
const res = await fetch(new Request("http://localhost/top"));
assert.equal(await res.text(), "hello from /top");

export default factory;
```

`allowedHosts` は、`localhost` と `127.0.0.1` 以外に許可する `Host` ヘッダーの一覧です。トンネル経由で外部ドメインからアクセスする場合に追加します。`sourceAliases`（`{ prefix, srcDir }` の配列）を指定すると、モノレポ内の他パッケージもビルド済み `dist` ではなくソースから直接読み込んで監視対象に含めます。

## 設定項目

| 項目 | 説明 |
| --- | --- |
| `root` | パッケージルートの絶対パス（通常は `import.meta.dirname`） |
| `rootDir` | ソースディレクトリ（`"src"` など） |
| `outDir` | 出力先ディレクトリ（`"dist"` など） |
| `entries` | エントリーポイントの一覧（`{ name, input }` の配列） |
| `formats` | 出力モジュール形式（`"es"`・`"cjs"` の配列） |
| `fileNamePattern` | 出力ファイル名のテンプレート（`[name]` と `[format]` を置換） |
| `alias` | 自パッケージ名インポートを解決する `{ prefix, srcRoot }` |
| `target` | `"library"`（既定値）・`"app"`・`"cli"` |
| `dev` | 開発サーバー設定（`entry`・`port`・`watch`・`allowedHosts`・`sourceAliases`） |

## 注意

- 実験的なパッケージです。設定スキーマは変更されることがあります。
- `plgg-bundle` は `plgg` 自体をビルドするツールであるため、循環依存を避ける目的で `plgg` に依存せずに実装されています。
- CLI コマンド専用パッケージです。`package.json` に `exports` がないため、プログラムからインポートして呼び出すことはできません。

## 関連

- [plgg-test](/packages/plgg-test/)
- [plgg](/packages/plgg/)
