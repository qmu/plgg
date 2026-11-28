# Changing and verifying a public API

A passing spec beside a function does not establish that another package can import it. A local spec can reach the implementation directly. A consumer uses the public entry point, compiled JavaScript and declarations. Follow a change to a CLI option through those interfaces to find where the behavior diverges.

## Test the contract from a consumer

An optional output filename has two distinct omissions. Leaving out `--out` is valid, while supplying the option with no following filename is an error. Declare a value-taking option in `plgg-cli` and test it entirely through public imports. Save this as `export.spec.ts` and run `npx plgg-test .`.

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

## Locate the failing interface

| Symptom | Where to look |
| --- | --- |
| Omitting an argument gives the wrong result | Run `npm test` in `packages/plgg-cli`. A wrong result tag points to argument parsing. A correct tag with the wrong output points to the handler's default. |
| The code runs but its types disagree | Run `node scripts/typecheck.ts plgg-cli` at the repository root. The test runner executes with the types stripped. Validate an unchecked input, or annotate a callback parameter when the incoming value is already checked and inference needs help. |
| Importing by package name fails | Trace the re-exports from `src/index.ts` and inspect `exports` in `package.json`. Run `npm run build` in the changed package, then check the consumer against the JavaScript and declarations produced by plgg-bundle. |
| Local specs pass but an article no longer runs | In `packages/guide`, run `npm run check:examples`. It extracts the actual manuscript code and checks and executes it against public APIs. Named modules can import each other within an edition. |

In this checkout, internal tests in plgg-foundry can reach `operate`, while the package root does not re-export it. Rebuilding alone cannot make that import work for consumers. [Model output and execution plans](/model-output/)

If a dependency or the reference exhibit has not yet been built, run `sh scripts/build.sh` from the repository root before testing the consumer. For instance, build plgg first if plgg-cli needs a newly exported core function. Finish in `packages/guide` with `npm run build` to check both editions, their internal links and their output. The repository conventions document the separate execution and type gates. [Development checks and coding conventions](https://github.com/qmu/plgg/blob/6c1cceddb46beac14972655cae04605aff025f80/CLAUDE.md)
