# Changing and verifying a public API

A passing spec beside a function does not establish that another package can import it. A local spec can reach the implementation directly. A consumer uses the public entry point, compiled JavaScript and declarations. First check how a consumer handles CLI arguments. Then follow an actual addition to the CLI library, `optionList`, from its source file to its public import and declarations.

## Test the contract from a consumer

An optional output filename has two distinct omissions. Leaving out `--out` is valid, while supplying the option with no following filename is an error. Declare a value-taking option in `plgg-cli` and test it entirely through public imports. Save this as `export.spec.ts` and run `npx plgg-test .`.

### `export.spec.ts`

```ts
import { getOr } from "plgg";
import {
  command,
  option,
  optionOf,
  parseOptions,
  type Invocation,
} from "plgg-cli";
import {
  all,
  check,
  errThen,
  okThen,
  test,
  toBe,
} from "plgg-test";

const spec = command("export", "Export rows", [
  option("out", "filename"),
]);
const parse = (tokens: readonly string[]) =>
  parseOptions(spec, tokens);

const destination = (inv: Invocation) =>
  getOr("stdout")(optionOf("out")(inv));

test("the output path is optional but needs a value when named", () =>
  all([
    check(
      parse([]),
      okThen((inv) =>
        toBe("stdout")(destination(inv)),
      ),
    ),
    check(
      parse(["--out", "rows.csv"]),
      okThen((inv) =>
        toBe("rows.csv")(destination(inv)),
      ),
    ),
    check(
      parse(["--out", ""]),
      okThen((inv) => toBe("")(destination(inv))),
    ),
    check(
      parse(["--out"]),
      errThen((e) =>
        toBe("MissingOptionValue")(e.__tag),
      ),
    ),
    check(
      parse(["--old"]),
      errThen((e) =>
        toBe("UnknownOption")(e.__tag),
      ),
    ),
  ]));
```

Choosing standard output as the default is a policy of this command. Applying it to a missing argument would quietly redirect output a user expected in a file. An explicitly empty string counts as a supplied value in the parser. If empty paths are invalid, validate the filename in the command.

## Read an added function through the built package

Suppose the caller selects rows to export with `--ids`. Commit `9d5014c1` added `optionList`, which splits a comma-separated value, trims whitespace and drops empty entries. Run `git show 9d5014c1 -- packages/plgg-cli/src/Cli/model/Invocation.ts` in the checkout to see the addition. Save this consumer as `consumer.ts` and run `node consumer.ts`.

### `consumer.ts`

```ts
import assert from "node:assert/strict";
import { command, option, optionList, parseOptions } from "plgg-cli";

const spec = command("export", "Export selected rows", [option("ids", "list")]);
const args = parseOptions(spec, ["--ids", "A, B,,C"]);
assert.ok(args.isOk());
const ids: readonly string[] = optionList("ids")(args.content);
assert.deepEqual(ids, ["A", "B", "C"]);

assert.match(import.meta.resolve("plgg-cli"), /\/dist\/index\.es\.js$/);
assert.throws(
  () => import.meta.resolve("plgg-cli/dist/index.es.js"),
  { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" },
);
```

The function is exported in `packages/plgg-cli/src/Cli/model/Invocation.ts`. The index in that directory already re-exports its contents through `Cli/index.ts` and then `src/index.ts`. This change reached the public entry without another export statement. When adding a new file, check that it has a path through those indices.

The bare package name resolves to `dist/index.es.js`. Naming that same file directly after the package name fails because the subpath is absent from the package's `exports`. A missing named export from the root calls for a different check. Trace the name through the source indices, rebuild the package, then compare the export in `dist/index.es.js` with its declaration in `dist/Cli/model/Invocation.d.ts`. Run `node consumer.ts` for the runtime result. Run `npm run check:examples` in `packages/guide` to typecheck the assignment to `ids` in the manuscript.

## Locate the failing interface

| Symptom | Where to look |
| --- | --- |
| Omitting an argument gives the wrong result | Run `npm test` in `packages/plgg-cli`. A wrong result tag points to argument parsing. A correct tag with the wrong output points to the handler's default. |
| The code runs but its types disagree | Run `node scripts/typecheck.ts plgg-cli` at the repository root. The test runner executes with the types stripped. Validate an unchecked input, or annotate a callback parameter when the incoming value is already checked and inference needs help. |
| Importing by package name fails | Trace the re-exports from `src/index.ts` and inspect `exports` in `package.json`. Run `npm run build` in the changed package, then check the consumer against the JavaScript and declarations produced by plgg-bundle. |
| Local specs pass but an article no longer runs | In `packages/guide`, run `npm run check:examples`. It extracts the actual manuscript code and checks and executes it against public APIs. Named modules can import each other within an edition. |

In this checkout, internal tests in plgg-foundry can reach `operate`, while the package root does not re-export it. Rebuilding alone cannot make that import work for consumers. [Checking model replies and plans](/model-output/)

If a dependency or the reference exhibit has not yet been built, run `sh scripts/build.sh` from the repository root before testing the consumer. For instance, build plgg first if plgg-cli needs a newly exported core function. Finish in `packages/guide` with `npm run build` to check both editions, their internal links and their output. The repository conventions document the separate execution and type gates. [Development checks and coding conventions](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/CLAUDE.md)
