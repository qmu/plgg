# plgg

**A functional toolkit for TypeScript that makes failure and absence part of the type.**

Values from outside arrive as `unknown`; you validate them and they get a type. Failure is a `Result`, not an exception. Absence is an `Option`, not `null`. Steps are joined with `pipe`, and branches are written exhaustively with `match`. No `as`, no `any`.

```sh
npm install plgg
```

[Get started](/getting-started/) · [Concepts](/concepts/types/) · [Packages](/packages/) · [GitHub](https://github.com/qmu/plgg)

> plgg is experimental. We build it for our own projects, and the public API may change without notice.

## plgg at a glance

Take a JSON body, validate it, and get back either a typed value or a list of what is wrong.

```ts
import assert from "node:assert/strict";
import { asNum, asObj, asStr, cast, chainResult,
  decodeJson, forProp, isErr, pipe } from "plgg";
import type { InvalidError, Num, Obj, Result,
  Str } from "plgg";

type User = Obj<{ name: Str; age: Num }>;

const asUser = (v: unknown): Result<User, InvalidError> =>
  cast(v, asObj, forProp("name", asStr), forProp("age", asNum));

const readUser = (body: string) =>
  pipe(decodeJson(body), chainResult(asUser));

const good = readUser('{"name":"Ada","age":36}');
assert.ok(good.isOk());
assert.equal(good.content.name.content, "Ada");

const bad = readUser('{"name":"","age":"36"}');
assert.ok(isErr(bad));
```

`readUser` never throws. Its type, `Result<User, InvalidError>`, tells the caller to handle both outcomes.

## Features

**Validation produces types.** A *caster* such as `asStr` or `asNum` takes `unknown` and returns a `Result`. A value that passed gets a named type such as `Str`, so it cannot be mixed up with a string nobody checked.

**Failure and absence are values.** With `Result<T, E>` and `Option<T>`, "may fail" and "may be missing" are written in the function's type. Callers cannot forget the `try`/`catch` or the `null` check.

**Just functions.** No classes, no method chains. Plain data and data-last functions, joined with `pipe`, `cast` and `proc`.

**The compiler finds missing branches.** Branch on tagged values with `match`, and an unhandled case is a type error.

**The same ideas, all the way to a web app.** HTTP server, HTTP client, SQL, browser UI, static sites, CLIs and a test runner are all packages built on the same types and functions.

## Packages

| Area | Packages |
| --- | --- |
| Core | [plgg](/packages/plgg/) |
| Server and client | [plgg-server, plgg-router, plgg-http, plgg-fetch](/packages/server/) |
| Databases | [plgg-sql, plgg-db-migration](/packages/sql/) |
| User interfaces | [plgg-view, plggmatic, plgg-flow](/packages/view/) |
| Documents and sites | [plggpress, plgg-md, plgg-highlight, plgg-cms](/packages/docs/) |
| Developer tools | [plgg-cli, plgg-test, plgg-bundle, plgg-parser](/packages/tools/) |
| AI | [plgg-mcp, plgg-foundry, plgg-token-metering](/packages/ai/) |

The full list is on [Packages](/packages/).

## Next

- [Getting started](/getting-started/): install plgg and run a first program.
- [Types first](/concepts/types/): the idea at the center of plgg code.
- [Compared with other libraries](/getting-started/): Zod, fp-ts and Effect.
