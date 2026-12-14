---
name: plgg-core
description: "Use when writing or reviewing TypeScript that uses plgg to validate unknown input, compose Option or Result pipelines, or match tagged values."
---

# plgg core

When tracing a plgg pipeline, check what each step receives and how it reports absence or failure.

## Validate external input

- Start with `unknown`. Write a caster returning `Result<T, InvalidError>` instead of asserting `as T`. For JSON text, start with `cast(text, decodeJson, asObj, forProp("id", asInt))` to validate an integer ID.
- `asStr` rejects `""` and yields a boxed `Str` on success. Read the string via `str.content`. Use `asSoftStr` for a plain string that may be empty.
- After `asObj`, use `forProp` for required fields. With `forOptionProp("bio", asSoftStr)`, omission yields `None`, while an explicit `null` fails validation.
- Object validation can collect multiple property errors. After narrowing the result to `Err<InvalidError>`, read `result.content.content.sibling` for the individual failures.

## Compose and handle results

- Use `fromNullable` for nullable lookups. In a `pipe`, use `getOr(fallback)` to supply a default or `okOr(reason)` to turn absence into an `Err`.
- `pipe` passes each return value along unchanged. Use `pipe(result, mapResult(f))` when `f` returns a plain value and `pipe(result, chainResult(f))` when it returns a `Result`.
- Use `cast` for synchronous steps returning `Result`; it runs every step and collects the failures. Use `await proc(input, asStr, tryCatch(save))` to mix validation with async work; in `proc`, an `Err` skips the remaining steps.
- A rejected promise makes `proc` reject. Wrap a throwing or rejecting external function with `tryCatch` to turn unexpected failures into `Err<Defect>`.
- Put the failure or absence handler first in `matchResult(onErr, onOk)` and `matchOption(onNone, onSome)`.
- For a union of boxes, define patterns with `const paid$ = pattern("Paid")` and pass arms like `[paid$(), handler]` to `match(value)(...)`. Cover each tag explicitly so TypeScript flags new variants.

## Look up examples on the `plgg` MCP server

Use `list_collections` to inspect schemas. Try `search_content` with `query` set to `forOptionProp`, `chainResult`, or `tryCatch`.
Call `get_article` with `{"collection":"docs","path":"/en/packages/plgg"}` for the core API, or substitute an English path below.

| Task | Path |
| --- | --- |
| Configure TypeScript and validate a config file | `/en/getting-started` |
| Build boxes and object casters | `/en/concepts/types` |
| Convert and fold Option and Result | `/en/concepts/option-result` |
| Choose pipe, flow, cast, or proc | `/en/concepts/composition` |
| Handle rejections and parallel work | `/en/concepts/async` |
| Match tags and partial content | `/en/concepts/match` |
