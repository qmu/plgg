---
layout: home
hero:
  name: plgg
  tagline: Failure and absence, as part of the type.
  text: Values from outside arrive as unknown; you validate them and they get a type. Failure is a Result, not an exception. Absence is an Option, not null. No as, no any.
  install: npm install plgg
primary: {label: Get started, link: /getting-started/}
secondary: {label: GitHub, link: "https://github.com/qmu/plgg"}
---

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

```plgg-flow
node Body at -220 -120 label "body: string"
node Dec at -220 -40 label "decodeJson"
node Cast at -220 40 label "asUser"
node Err at 46 -40 label "Err<InvalidError>"
node Ok at 46 40 label "Ok<User>"
node Caller at 230 0 label "caller"
Body -> Dec
Dec -> Cast
Dec -> Err "not JSON"
Cast -> Ok "all pass"
Cast -> Err
Ok -> Caller
Err -> Caller
```
The figure is the path of `readUser` above. Down the left column, `decodeJson` turns the string into `unknown`, and `asUser` gives it a type. Every failure lands in `Err<InvalidError>` on the right; nothing is thrown, and the caller at the far right handles both.
The figure is the path of `readUser` above. `decodeJson` turns the string into `unknown`, and `asUser` gives it a type. Every failure lands in `Err<InvalidError>`; nothing is thrown.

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
| Server and client | [plgg-server](/packages/plgg-server/), [plgg-router](/packages/plgg-router/), [plgg-http](/packages/plgg-http/), [plgg-fetch](/packages/plgg-fetch/) |
| Databases | [plgg-sql](/packages/plgg-sql/), [plgg-db-migration](/packages/plgg-db-migration/) |
| User interfaces | [plgg-view](/packages/plgg-view/), [plggmatic](/packages/plggmatic/), [plgg-flow](/packages/plgg-flow/) |
| Documents and sites | [plggpress](/packages/plggpress/), [plgg-md](/packages/plgg-md/), [plgg-highlight](/packages/plgg-highlight/), [plgg-cms](/packages/plgg-cms/) |
| Developer tools | [plgg-cli](/packages/plgg-cli/), [plgg-test](/packages/plgg-test/), [plgg-bundle](/packages/plgg-bundle/), [plgg-parser](/packages/plgg-parser/) |
| AI | [plgg-mcp](/packages/plgg-mcp/), [plgg-foundry](/packages/plgg-foundry/), [plgg-token-metering](/packages/plgg-token-metering/) |

The full list is on [Packages](/packages/).

## Next

- [Getting started](/getting-started/): install plgg and run a first program.
- [Types first](/concepts/types/): the idea at the center of plgg code.
- [Compared with other libraries](/getting-started/#compared-with-other-libraries): Zod, fp-ts and Effect.
