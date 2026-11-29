# plgg-cli

A toolkit for building command-line programs. Declare commands and options as data, parse `process.argv` into a validated `Invocation`, and turn the handler's `Result` into stdout, stderr and an exit code. It does not spawn external programs.

```plgg-flow
node Def at -190 -90 label "command / option"
node Argv at -190 0 label "process.argv"
node Parse at 30 -90 label "Parse and validate"
node Inv at 230 -90 label "Invocation"
node Bad at 30 0 label "Usage error"
node Hd at 230 0 label "Handler"
node Out at 230 90 label "stdout"
node Err at 30 90 label "stderr and exit code"
Def -> Parse
Argv -> Parse
Parse -> Inv "valid"
Parse -> Bad "invalid"
Inv -> Hd
Hd -> Out "Ok"
Hd -> Err "Err"
Bad -> Err
```

Arguments are parsed against the declared commands; a valid `Invocation` goes to the handler. The handler's `Ok` goes to stdout. Its `Err`, and any parse failure, go to stderr with a non-zero exit code.

## Install

```sh
npm install plgg plgg-cli
```

## Usage

### A single-command program

A handler takes an `Invocation` and returns `Promise<Result<string, string>>`. An `Ok` string goes to stdout; an `Err` string goes to stderr with a non-zero exit code. `runSingleWith` takes the arguments and the console explicitly, which makes it easy to test.

```ts
import assert from "node:assert/strict";
import { getOr, ok, pipe } from "plgg";
import { command, flag, hasFlag, option, optionOf, runSingleWith,
  type Invocation } from "plgg-cli";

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

The undeclared `--nope` is an `UnknownOption`, so the program fails. A value option with no following value is a `MissingOptionValue`. In a real program, call `runSingle(greet, handler)`: it reads `process.argv` and writes to the real console.

### A program with subcommands

`program` groups several commands. Pass it, with a handler per command name, to `runWith` (or `runCli` in a real program). `usage` builds the help text.

```ts
import assert from "node:assert/strict";
import { err, ok } from "plgg";
import { command, option, optionInt, program, runWith, usage,
  type Invocation } from "plgg-cli";

const app = program("calc", "a tiny calculator", [
  command("double", "double a number", [
    option("n", "int", "the number"),
  ]),
]);

const double = async (inv: Invocation) => {
  const n = optionInt("n", 0)(inv);
  return n.isOk()
    ? ok(String(n.content * 2))
    : err(n.content);
};

const out: string[] = [];
const fakeConsole = {
  out: (m: string) => out.push(m),
  err: (m: string) => out.push("ERR " + m),
  fail: () => out.push("EXIT 1"),
};

await runWith(app, { double }, ["double", "--n", "21"], fakeConsole);
assert.equal(out[0], "42");
assert.match(usage(app), /double/);
```

## Main API

| Name | Description |
| --- | --- |
| `program(name, summary, commands)` | Declares a program with several commands. |
| `command(name, summary, options)` | Declares one command. |
| `option(name, valueName, description)` | Declares an option that takes a value (`--name value`). |
| `flag(name, description)` | Declares a boolean flag with no value. |
| `optionOf(name)` | Reads an option's value as an `Option`. |
| `optionList(name)` | Splits a comma-separated value into a trimmed array; empty when absent. |
| `optionInt(name, fallback)` | Reads an option as an integer; failure is an `Err`. |
| `hasFlag(name)` | Whether a flag was given. |
| `parseOptions(command, tokens)` | Parses arguments into `Result<Invocation, CliError>`. |
| `runCli` / `runWith` | Run a program; `runWith` takes the arguments and console. |
| `runSingle` / `runSingleWith` | Run a single-command program. |
| `usage(program)` | Builds the help text. |
| `CliConsole` / `nodeConsole` | The output interface and its Node.js implementation. |
| `CliError` | The union of `UnknownOption` and `MissingOptionValue`; `formatCliError` renders it. |

## Notes

Experimental. Only `nodeConsole` and `readArgv` touch `process`; everything else is pure. The only runtime dependency is `plgg`.

## Related

- [plgg](/packages/plgg/)
- [plgg-db-migration](/packages/plgg-db-migration/)
