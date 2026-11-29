# plgg-parser

A parser combinator library. Build parsers for config formats, small languages or lexers by combining small parsers with functions. Its only dependency is plgg.

```plgg-flow
node Small at -180 -150 label "char / digit"
node Comb at 100 -150 label "map / many / sepBy"
node Big at 100 -50 label "Parser<A, S>"
node State at -167 50 label "ParseState<S>"
node Run at 100 50 label "run"
node Ok at 20 150 label "Parsed<A, S>"
node Err at 190 150 label "InvalidError"
Small -> Comb "combine"
Comb -> Big
Big -> Run step
State -> Run "input, position"
Run -> Ok "success"
Run -> Err "failure"
```

Small parsers are joined by combinators into one `Parser`. `run` feeds it a state holding the input and position, and gets back a `Result`: a `Parsed` with the value and advanced state, or an `InvalidError` with the position.

## Install

```sh
npm install plgg plgg-parser
```

## The shape of a parser

A parser is not a class. It is a plain function:

```text
Parser<A, S> = (state: ParseState<S>) => Result<Parsed<A, S>, InvalidError>
```

`ParseState<S>` holds the source string, the current position and a user state `S`. On success a parser returns the value `A` it read and the advanced state. A failure is an `InvalidError` that includes the position. Nothing throws.

## Reading a list of numbers

This turns a string like `[1, 2, 3]` into an array of numbers.

```ts
import assert from "node:assert/strict";
import { pipe } from "plgg";
import { between, char, digit, eof, left, many, many1, map, right, run,
  sepBy, whitespace, type Parser } from "plgg-parser";

type P<A> = Parser<A, null>;

const spaces: P<ReadonlyArray<string>> =
  many(whitespace);
const token = <A>(p: P<A>): P<A> =>
  left(p, spaces);

const digits: P<ReadonlyArray<string>> =
  many1(digit);
const number: P<number> = pipe(
  digits,
  map((ds: ReadonlyArray<string>) =>
    Number(ds.join("")),
  ),
  token,
);

const list: P<ReadonlyArray<number>> = pipe(
  number,
  sepBy(token(char(","))),
  between(token(char("[")), token(char("]"))),
);

const parseList = (src: string) =>
  run(left(right(spaces, list), eof), src, null);

assert.deepEqual(
  parseList("[1, 2, 30]").content,
  [1, 2, 30],
);
assert.deepEqual(parseList("[ ]").content, []);

const bad = parseList("[1, x]");
assert.ok(bad.isErr());
assert.match(
  bad.content.content.message,
  /at position \d+/,
);
```

`run(parser, source, userState)` runs a parser from the start and returns `Result<A, InvalidError>`. `run` succeeds even if the parser does not read the whole input. To require the whole input, add `eof`, as in `left(parser, eof)`.

## Choice and optional parts

`or` tries parsers from left to right and uses the first that succeeds. No marker is needed to backtrack: a failure carries no state, so the next alternative starts from the same place. `optional` turns a failure into `None`.

```ts
import assert from "node:assert/strict";
import { isSome, pipe } from "plgg";
import { literal, map, optional, or, run, type Parser } from "plgg-parser";

type P<A> = Parser<A, null>;

const word = (s: string): P<string> => literal(s);
const bool: P<boolean> = or(
  pipe(word("true"), map(() => true)),
  pipe(word("false"), map(() => false)),
);

assert.equal(run(bool, "false", null).content, false);

const notMatched = run(bool, "yes", null);
assert.ok(notMatched.isErr());
// Each alternative's failure is collected in sibling
assert.equal(
  notMatched.content.content.sibling.length,
  2,
);

const sign = optional(word("-"));
const minus = run(sign, "-1", null);
assert.ok(minus.isOk() && isSome(minus.content));
const plain = run(sign, "1", null);
assert.ok(plain.isOk() && !isSome(plain.content));
```

## User state

`S` can be anything. Remembering the previous token lets a grammar handle context-dependent meaning, such as `/` being either division or a regular expression. Read it with `getUserState` and update it with `setUserState(f)`.

```ts
import assert from "node:assert/strict";
import { pipe } from "plgg";
import { andThen, char, getUserState, many, right, run, setUserState,
  type Parser } from "plgg-parser";

type P<A> = Parser<A, number>;

// Count up on every "("
const open: P<true> = right(
  char("("),
  setUserState((n: number) => n + 1),
);

const depth: P<number> = pipe(
  many(open),
  andThen(() => getUserState),
);

const start: number = 0;
assert.equal(run(depth, "(((", start).content, 3);
```

## Main API

### Types

| Name | Description |
| --- | --- |
| `Parser<A, S>` | The parser function type |
| `ParseState<S>`, `initState(source, userState)` | Source, position and user state, and its initial value |
| `Parsed<A, S>`, `parsed(value, state)` | A success: the value and the next state |
| `parseError(message, position, sibling?)` | Build an `InvalidError` that includes the position |

### Basic parsers

| Name | Description |
| --- | --- |
| `literal(s)` | Match the string `s` |
| `char(c)`, `oneOf(chars)`, `noneOf(chars)` | Match one character |
| `satisfy(label, pred)` | Match one character that meets a condition |
| `anyChar`, `digit`, `letter`, `alphaNum`, `whitespace` | Character classes |
| `eof` | Match the end of input |
| `succeed(value)`, `fail(message)` | Succeed or fail without reading |

### Combinators

| Name | Description |
| --- | --- |
| `map(f)`, `andThen(f)` | Transform the result; choose the next parser |
| `seq(parsers)` | Read in order, collecting results in an array |
| `left(a, b)`, `right(a, b)` | Read both, keep one result |
| `or(...parsers)` | Use the first that succeeds |
| `optional(p)` | Turn a failure into `None` |
| `many(p)`, `many1(p)` | Repeat zero or more, one or more times |
| `sepBy(sep)(p)`, `sepBy1(sep)(p)` | Items separated by a separator |
| `between(open, close)(p)` | Something enclosed by open and close |
| `lookahead(p)`, `notFollowedBy(p)` | Look ahead without consuming input |
| `lazy(() => p)` | Build a parser later, for recursive grammars |
| `getUserState`, `setUserState(f)` | Read or update the user state |
| `run(p, source, userState)` | Run a parser |

## Notes

- This package is experimental. The API may change.
- `many` and `seq` loop internally, so long inputs do not recurse per element.
- `many` stops when a parser succeeds without consuming input. It never loops forever.

## Related

- [plgg](/packages/plgg/)
- [plgg-test](/packages/plgg-test/)
