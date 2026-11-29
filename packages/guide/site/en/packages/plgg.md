# plgg

The core package. Every other package is built on the types and functions here. It has no dependencies.

```sh
npm install plgg
```

## Main API

### Composition

| Name | Description |
| --- | --- |
| `pipe(x, f, g, …)` | Pass a value through functions in order |
| `flow(f, g, …)` | Build a function from a chain of functions |
| `cast(x, f, g, …)` | Apply functions returning `Result` in order, stopping at a failure |
| `proc(x, f, g, …)` | Apply functions returning a value, `Result` or `Promise` in order, stopping at a failure |
| `match(x)(…)` | Branch exhaustively on tags or literals |
| `tryCatch(f)` | Turn a throwing function into one that returns `Result` |

### Option

| Name | Description |
| --- | --- |
| `some(x)`, `none()` | Build an `Option` |
| `fromNullable(x)` | `null`/`undefined` to `None`, anything else to `Some` |
| `isSome`, `isNone` | Test which it is |
| `mapOption(f)`, `chainOption(f)` | Transform or chain only when there is a value |
| `matchOption(onNone, onSome)` | Handle both cases |
| `getOr(fallback)` | Use a default when empty |
| `okOr(error)` | `Err` when empty |

### Result

| Name | Description |
| --- | --- |
| `ok(x)`, `err(e)` | Build a `Result` |
| `isOk`, `isErr` | Test which it is |
| `mapResult(f)`, `mapErr(f)` | Transform the success or the failure |
| `chainResult(f)` | Chain the next step only on success |
| `matchResult(onErr, onOk)` | Handle both cases |
| `toOption` | Drop the failure and get an `Option` |
| `collectResults` | An array of `Result`s to a `Result` of an array |

### Validation (casters)

| Name | Type on success |
| --- | --- |
| `asSoftStr`, `asStr` | `string`; a non-empty `Str` |
| `asNum`, `asInt`, `asFloat`, `asBigInt` | Numbers |
| `asBool` | A boolean |
| `asTime` | `Date` |
| `asBin` | Bytes |
| `asAlphabet`, `asAlphanumeric`, `asCamelCase`, `asKebabCase`, `asSnakeCase`, `asPascalCase` | Strings of a fixed shape |
| `asObj`, `asDictOf(f)` | An object; a dictionary whose values all pass `f` |
| `asVec`, `asVecOf(f)` | An array; an array whose elements all pass `f` |
| `forProp(key, f)`, `forOptionProp(key, f)` | Validate one property |
| `refine(pred, message)` | Fail when a condition is not met |

### Box and tagged values

| Name | Description |
| --- | --- |
| `box(tag)(content)` | Build a `Box` |
| `pattern(tag)(partial?)` | Build a pattern for `match` |
| `otherwise` | Match everything left in a `match` |
| `hasTag`, `isBoxWithTag` | Test a tag |

### JSON

| Name | Description |
| --- | --- |
| `decodeJson(text)` | Read JSON, returning `Result<unknown, InvalidError>` |
| `encodeJson(value)` | Write a JSON string |
| `toJsonReady`, `fromJsonReady` | Convert values holding `Option`s or `Date`s to and from a JSON-ready shape |

### Errors

| Name | Description |
| --- | --- |
| `InvalidError` | A validation failure; the list of failures is in `sibling` |
| `Defect` | An unexpected failure, such as an exception caught by `tryCatch` |
| `printPlggError`, `plggErrorMessage` | Make an error readable |

## Usage

Usage is covered in the concept pages.

- [Types first](/concepts/types/)
- [Option and Result](/concepts/option-result/)
- [pipe, cast and proc](/concepts/composition/)
- [match](/concepts/match/)
- [Asynchronous code](/concepts/async/)
