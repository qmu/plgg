# plgg-test

A small test runner for code written with plgg. It finds and runs `*.spec.ts` files. Assertions are functions that return a `Result`: no `expect(x).toBe(y)` chains, and no exceptions on mismatch.

```plgg-flow
node Dir at -240 -150 label "src"
node Disc at -80 -150 label "Find *.spec.ts"
node Reg at 182 -150 label "describe / test"
node Run at 182 -50 label "Parallel runner"
node Asr at 182 50 label "Assertion"
node Cov at -80 -50 label "Coverage"
node Rep at 60 150 label "Reporter"
node Exit at 212 150 label "Exit code"
Dir -> Disc
Disc -> Reg "register"
Reg -> Run step
Run -> Asr "returns"
Run -> Cov "--coverage"
Asr -> Rep
Rep -> Exit
```

Each found file registers its `describe` and `test` blocks, and the runner executes them in parallel. A test reports through the `Assertion` it returns, not by throwing; the reporter collects these and sets the exit code.

## Install

```sh
npm install -D plgg-test
```

Add it to the scripts in `package.json`:

```json
{
  "scripts": {
    "test": "plgg-test src",
    "test:watch": "plgg-test src --watch",
    "coverage": "plgg-test src --coverage"
  }
}
```

`plgg-test src` runs every `*.spec.ts` under `src`. TypeScript runs directly through Node's type stripping, so there is no type checking. Run `tsc --noEmit` separately for that.

## Writing tests

A test body returns its verdict (an `Assertion`). The runner reads that return value to decide pass or fail. `check(value, matcher, …)` applies several matchers to one value and reports every failure.

```ts
import { asInt } from "plgg";
import { check, describe, test, toBe, toContain, toHaveLength
} from "plgg-test";

const words = (s: string) =>
  s.split(" ").filter((w) => w !== "");

describe("words", () => {
  test("splits on spaces", () =>
    check(
      words("plgg test  runner"),
      toHaveLength(3),
      toContain("test"),
    ));

  test("returns nothing for blank input", () =>
    check(words("   "), toHaveLength(0)));
});

test("asInt keeps an integer", () =>
  check(asInt(7).content, toBe(7)));
```

## Checking Result and Option

`okThen`, `errThen` and `someThen` take out the content and pass it to the next matcher, so there is no `if (isOk(r))` branch to write. `shouldBeOk()`, `shouldBeErr()` and friends only check which case it is.

```ts
import { asInt, fromNullable, ok } from "plgg";
import { check, errThen, okThen, shouldBeErr, shouldBeNone, someThen,
  test, toBe, toContain, toEqual } from "plgg-test";

test("asInt accepts 42", () =>
  check(asInt(42), okThen(toBe(42))));

test("asInt rejects a fraction", () =>
  check(
    asInt(1.5),
    errThen((e) =>
      check(e.content.message, toContain("integer")),
    ),
  ));

test("a nested Ok", () =>
  check(ok({ id: 1 }), okThen(toEqual({ id: 1 }))));

test("Option from a Map", () => {
  const m = new Map([["a", 1]]);
  return check(
    fromNullable(m.get("a")),
    someThen(toBe(1)),
  );
});

test("a missing key is None", () =>
  check(
    fromNullable(new Map().get("x")),
    shouldBeNone(),
  ));

test("bad input is an Err", () =>
  check(asInt("x"), shouldBeErr()));
```

## Spies

`vi.fn` builds a function that records its calls in `mock.calls`. `deepEqual` is the same comparison `toEqual` uses.

```ts
import { all, check, deepEqual, test, toBe, vi } from "plgg-test";

const notifyAll = (
  names: ReadonlyArray<string>,
  send: (to: string) => unknown,
) => names.forEach((n) => send(n));

test("sends to everyone", () => {
  const send = vi.fn();
  notifyAll(["ada", "alan"], send);
  return all([
    check(send.mock.calls.length, toBe(2)),
    check(
      send.mock.calls.some((c) =>
        deepEqual(c, ["alan"]),
      ),
      toBe(true),
    ),
  ]);
});
```

`vi.spyOn(object, key)` replaces a method, and `mockRestore()` puts it back. `vi.stubGlobal` and `vi.stubEnv` replace globals and environment variables.

## Concurrency

Tests within a file run concurrently, four at a time by default. Set `PLGG_TEST_CONCURRENCY` to change the number. Files run one at a time.

- Put tests that rely on state left by an earlier test inside `suite.serial(name, fn)` (alias `describe.serial`). They run one by one in registration order.
- To run a whole file serially, put `// @plgg-test-concurrency 1` at the top.
- A file that uses `vi.stubGlobal` or `vi.stubEnv` runs serially automatically.
- With `// @plgg-test-environment dom` at the top, the file runs with a DOM. It also runs serially.

## Coverage

`plgg-test src --coverage` collects coverage and exits non-zero when any of the four metrics falls below its threshold. A plain `plgg-test src` does not collect coverage, so run `--coverage` before a release and in CI.

## Main API

### Registering tests

| Name | Description |
| --- | --- |
| `test(name, fn)`, `it` | Register a test; `fn` returns an `Assertion` |
| `describe(name, fn)`, `suite` | Group tests; `.serial` runs them in order |
| `beforeEach(fn)`, `afterEach(fn)` | Run before and after each test |

### Matching

| Name | Description |
| --- | --- |
| `check(value, ...matchers)` | Apply matchers to a value and collect every failure |
| `toBe(x)`, `toEqual(x)` | Identical; structurally equal |
| `toContain(x)`, `toHaveLength(n)` | Contains; has length `n` |
| `toBeGreaterThan(n)`, `toBeGreaterThanOrEqual(n)` | Compare sizes |
| `toBeInstanceOf(C)`, `toBeUndefined()`, `toBeNull()` | Check a type or value |
| `shouldBeOk()`, `shouldBeErr()`, `shouldBeSome()`, `shouldBeNone()` | Check which case a `Result` or `Option` is |
| `okThen(f)`, `errThen(f)`, `someThen(f)` | Take out the content and pass it to the next matcher |
| `not(m)`, `all(list)`, `allAsync(list)`, `andThen(a, f)` | Combine assertions |
| `pass(x)`, `fail(detail)`, `isAssertion` | Build your own matchers |
| `Assertion`, `Matcher`, `Pass`, `Fail` | Assertion types |
| `deepEqual(a, b)` | Structural comparison |

### Test doubles

| Name | Description |
| --- | --- |
| `vi.fn(impl?)` | A function that records its calls |
| `vi.spyOn(object, key)` | Replace a method with a recording function |
| `vi.stubGlobal`, `vi.unstubAllGlobals` | Replace or restore globals |
| `vi.stubEnv`, `vi.unstubAllEnvs` | Replace or restore environment variables |

## Notes

- This package is experimental. The API may change.
- It does not type-check. Run `tsc --noEmit` separately.

## Related

- [plgg](/packages/plgg/)
- [plgg-bundle](/packages/plgg-bundle/)
