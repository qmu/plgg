# plgg-bundle

TypeScript のパッケージをビルドするツールです。ライブラリなら ESM と CommonJS の両方と、ファイルごとの型宣言（`.d.ts`）を出力します。ブラウザーのアプリなら、依存を含めた一つの ESM にまとめます。自動で再読み込みする開発サーバーも付いています。依存するのは、プロジェクトの TypeScript だけです。

```plgg-flow
node Cfg at 0 -150 label "bundle.config.ts"
node Tgt at 0 -60 label "target"
node Lib at -150 30 label "library"
node App at 0 30 label "app"
node Cli at 150 30 label "cli"
node LibOut at -150 120 label "ESM・CJS と .d.ts"
node One at 75 120 label "一つの ESM"
node Dev at 200 -150 label "plgg-bundle dev"
node Reload at 200 -60 label "SSE で再読み込み"
Cfg -> Tgt
Tgt -> Lib
Tgt -> App
Tgt -> Cli
Lib -> LibOut
App -> One "ブラウザー向け"
Cli -> One "Node 向け"
Cfg -> Dev "dev"
Dev -> Reload "変更を監視"
```

一つの設定の `target` で出力の形が決まります。`library` は二つの形式と型宣言に、`app` と `cli` は一つの ESM になります。`dev` を書くと、同じ設定で開発サーバーも動きます。

## インストール

```sh
npm install -D plgg-bundle typescript
```

## 設定を書く

パッケージの直下に `bundle.config.ts` を置き、設定の値を `export default` します。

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

この設定では `src/index.ts` から `dist/index.es.js`・`dist/index.cjs.js` と、`dist` の下の `.d.ts` を作ります。`alias` は、パッケージの中で自分の名前を使った import（`my-lib/Parse/run` など）を `src` の下に解決するための設定です。

外部の依存（バンドルに含めず、実行時に読み込むもの）は設定に書きません。`package.json` の依存から決まります。`node:` で始まるものも外部になります。

## ビルドする

パッケージのディレクトリで実行します。

```sh
npx plgg-bundle              # ./bundle.config.ts を読む
npx plgg-bundle my.config.ts # 別の設定ファイルを使う
```

`package.json` の `build` スクリプトにしておくのが普通です。

```json
{
  "scripts": {
    "build": "plgg-bundle"
  }
}
```

## 出力の種類

`target` で何を作るかを選びます。省略すると `"library"` です。

| `target` | 出力 | 依存 |
| --- | --- | --- |
| `"library"` | 入口ごとに ESM と CommonJS、ファイルごとの `.d.ts` | `package.json` の依存と `node:*` は外部 |
| `"app"` | ブラウザー向けの、一つの ESM | すべて含める。外部は `node:*` だけ |
| `"cli"` | Node 向けの、一つの ESM | `package.json` の依存と `node:*` は外部 |

## 開発サーバー

設定に `dev` を加えると、`plgg-bundle dev` で開発サーバーを起動できます。ファイルを監視し、変更があればアプリを読み込み直して、ブラウザーを Server-Sent Events で再読み込みします。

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

`entry` のモジュールは、`Request` を受け取って `Response` を返す関数を作るもの（`FetchFactory`）を `export default` します。ファイルが変わるたびに、開発サーバーはこのモジュールを読み込み直し、関数を作り直します。プロセスは再起動しません。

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

`allowedHosts` は、`localhost` と `127.0.0.1` 以外に受け付ける `Host` ヘッダーです。トンネルなどで外部の名前から開くときに加えます。`sourceAliases`（`{ prefix, srcDir }` の配列）を書くと、他のパッケージのソースも監視し、ビルド済みの `dist` の代わりにソースから読み込みます。

## 設定の項目

| 項目 | 説明 |
| --- | --- |
| `root` | パッケージのルート（絶対パス）。ふつうは `import.meta.dirname` |
| `rootDir` | ソースのディレクトリ（`"src"` など） |
| `outDir` | 出力先（`"dist"` など） |
| `entries` | 入口の一覧。`{ name, input }` の配列 |
| `formats` | `"es"`・`"cjs"` の配列 |
| `fileNamePattern` | 出力ファイル名の形。`[name]` と `[format]` を置き換える |
| `alias` | 自分の名前の import を解決する `{ prefix, srcRoot }` |
| `target` | `"library"`（既定）・`"app"`・`"cli"` |
| `dev` | 開発サーバーの設定。`entry`・`port`・`watch`・`allowedHosts`・`sourceAliases` |

## 注意

- 実験的なパッケージです。設定の形は変わることがあります。
- plgg-bundle は、自分がビルドする plgg に依存しないよう、plgg の `Result` や `Option` を使わずに書かれています。
- 公開しているのはコマンドだけです。`package.json` に `exports` が無いので、JavaScript から import して使うことはできません。

## 関連

- [plgg-test](/packages/plgg-test/)
- [plgg](/packages/plgg/)
