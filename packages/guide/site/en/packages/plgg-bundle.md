# plgg-bundle

A build tool for TypeScript packages. For a library it emits both ESM and CommonJS plus a per-file declaration tree (`.d.ts`). For a browser app it bundles everything into one ESM file. It also has a dev server with automatic reload. Its only dependency is the project's own TypeScript.

```plgg-flow
node Cfg at 0 -150 label "bundle.config.ts"
node Tgt at 0 -60 label "target"
node Lib at -150 30 label "library"
node App at 0 30 label "app"
node Cli at 150 30 label "cli"
node LibOut at -150 120 label "ESM, CJS and .d.ts"
node One at 75 120 label "One ESM file"
node Dev at 200 -150 label "plgg-bundle dev"
node Reload at 200 -60 label "SSE reload"
Cfg -> Tgt
Tgt -> Lib
Tgt -> App
Tgt -> Cli
Lib -> LibOut
App -> One "browser"
Cli -> One "Node"
Cfg -> Dev "dev"
Dev -> Reload "on change"
```

The `target` in one config decides the output. `library` gives two formats plus declarations; `app` and `cli` each give one ESM file. Adding `dev` runs a dev server from the same config.

## Install

```sh
npm install -D plgg-bundle typescript
```

## Writing the config

Put a `bundle.config.ts` at the package root and `export default` the config value.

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

This config builds `dist/index.es.js` and `dist/index.cjs.js` from `src/index.ts`, plus `.d.ts` files under `dist`. `alias` resolves imports that use the package's own name (such as `my-lib/Parse/run`) to files under `src`.

External dependencies (left as runtime imports instead of bundled) are not part of the config. They come from the dependencies in `package.json`. Anything starting with `node:` is external too.

## Building

Run it in the package directory:

```sh
npx plgg-bundle              # reads ./bundle.config.ts
npx plgg-bundle my.config.ts # use another config file
```

Usually it is the `build` script in `package.json`:

```json
{
  "scripts": {
    "build": "plgg-bundle"
  }
}
```

## Output kinds

`target` chooses what to build. It defaults to `"library"`.

| `target` | Output | Dependencies |
| --- | --- | --- |
| `"library"` | ESM and CommonJS per entry, per-file `.d.ts` | `package.json` dependencies and `node:*` stay external |
| `"app"` | One ESM file for the browser | Everything is bundled; only `node:*` stays external |
| `"cli"` | One ESM file for Node | `package.json` dependencies and `node:*` stay external |

## Dev server

Add a `dev` section to the config and start the dev server with `plgg-bundle dev`. It watches files, reloads the app on change, and reloads the browser over Server-Sent Events.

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

The `entry` module `export default`s a factory (`FetchFactory`) that builds a function from `Request` to `Response`. Each time a file changes, the dev server re-imports this module and builds the function again. The process does not restart.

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

`allowedHosts` lists `Host` headers accepted besides `localhost` and `127.0.0.1`. Add a name there when you open the app through a tunnel. With `sourceAliases` (an array of `{ prefix, srcDir }`), the dev server also watches another package's source and loads it from source instead of its built `dist`.

## Config fields

| Field | Description |
| --- | --- |
| `root` | Package root (absolute path); usually `import.meta.dirname` |
| `rootDir` | Source directory, such as `"src"` |
| `outDir` | Output directory, such as `"dist"` |
| `entries` | The entries, an array of `{ name, input }` |
| `formats` | An array of `"es"` and `"cjs"` |
| `fileNamePattern` | Output file name template; `[name]` and `[format]` are replaced |
| `alias` | `{ prefix, srcRoot }` for resolving imports of the package's own name |
| `target` | `"library"` (default), `"app"` or `"cli"` |
| `dev` | Dev server settings: `entry`, `port`, `watch`, `allowedHosts`, `sourceAliases` |

## Notes

- This package is experimental. The config shape may change.
- plgg-bundle does not use plgg's `Result` or `Option`, so that it never depends on plgg, which it builds.
- Only the command is published. `package.json` has no `exports`, so it cannot be imported from JavaScript.

## Related

- [plgg-test](/packages/plgg-test/)
- [plgg](/packages/plgg/)
