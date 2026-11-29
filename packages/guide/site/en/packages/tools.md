# Developer tools

| Package | Role |
| --- | --- |
| `plgg-cli` | Command-line programs: commands and options as data, argument parsing, and `Result` to exit code. |
| `plgg-test` | A small test runner. Finds and runs `*.spec.ts`, including tests that need a DOM. |
| `plgg-bundle` | A library build tool. Emits ESM, CommonJS and per-file type declarations, with no new dependencies. |
| `plgg-parser` | Parser combinators. A parser is a function returning `Result`, joined with `pipe` and `flow`. |

## plgg-cli

```sh
npm install plgg plgg-cli
```

Define the command's name and the options it accepts as values. The handler receives the parsed arguments and returns `Promise<Result<string, string>>`. An `Ok` string goes to stdout; an `Err` string goes to stderr and the exit code is non-zero.

```ts
import assert from "node:assert/strict";
import { getOr, ok, pipe } from "plgg";
import {
  command,
  flag,
  hasFlag,
  option,
  optionOf,
  runSingleWith,
  type Invocation,
} from "plgg-cli";

const greet = command("greet", "Print a greeting", [
  option("name", "text", "who to greet"),
  flag("loud", "shout"),
]);

const handler = async (inv: Invocation) => {
  const name = pipe(inv, optionOf("name"), getOr("world"));
  const line = `hello, ${name}`;
  return ok(hasFlag("loud")(inv) ? line.toUpperCase() : line);
};

const out: string[] = [];
const fakeConsole = {
  out: (m: string) => out.push(m),
  err: (m: string) => out.push("ERR " + m),
  fail: () => out.push("EXIT 1"),
};

await runSingleWith(greet, handler, ["--name", "Ada"], fakeConsole);
await runSingleWith(greet, handler, ["--loud"], fakeConsole);
await runSingleWith(greet, handler, ["--nope"], fakeConsole);

assert.equal(out[0], "hello, Ada");
assert.equal(out[1], "HELLO, WORLD");
assert.match(out[2] ?? "", /^ERR greet:/);
assert.equal(out[3], "EXIT 1");
```

A real program calls `runSingle(greet, handler)` instead of `runSingleWith`; it reads `process.argv` and writes to the real console. With several commands, use `program` and `runCli`.

## plgg-test

```sh
npm install -D plgg-test
npx plgg-test src
```

Define tests with `test` and check values with `check` and a matcher. For `Result`, use `okThen` and `errThen`.

```ts
import { asInt } from "plgg";
import { check, errThen, okThen, test, toBe } from "plgg-test";

test("asInt accepts an integer", () =>
  check(asInt(3), okThen((n) => check(n, toBe(3)))),
);

test("asInt rejects a fraction", () =>
  check(asInt(1.5), errThen(() => check(true, toBe(true)))),
);
```

Put `// @plgg-test-environment dom` at the top of a file to run its tests with a DOM. `vi.fn`, `vi.spyOn` and `vi.stubGlobal` are available.

## plgg-bundle

```sh
npm install -D plgg-bundle
npx plgg-bundle
```

Write the entry points and output in `bundle.config.ts`. Add a `dev` section and it becomes a dev server that watches files, rebuilds, and reloads the browser.

## plgg-parser

A parser takes a `ParseState<S>` and returns `Result<Parsed<A, S>, InvalidError>`; `S` is a state slot you can use freely. Small parsers for strings and regular expressions are joined with sequence, choice and repetition into larger ones. The TypeScript lexer in plgg-highlight is written with this package.

## Next

- [Contributing](/contributing/)
