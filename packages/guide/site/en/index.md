# Getting started with plgg

plgg is a TypeScript library for checking values as they enter a program and carrying the outcome to the caller. A display name supplied on the command line might be missing or empty. Check it at the entry point and the greeting function can take a value whose type guarantees at least one character. A failed check gives the caller a reason.

## Run a check

In a Node.js project, run `npm install plgg` and save the following as `name.mjs`. Try the three invocations in the table below.

```js
import { asStr, matchResult, pipe } from "plgg";

console.log(
  pipe(
    asStr(process.argv[2]),
    matchResult(
      () => "Enter a display name",
      (name) => "Hello, " + name.content,
    ),
  ),
);
```

| Command | Output | What reached the callback |
| --- | --- | --- |
| `node name.mjs Jun` | `Hello, Jun` | The success branch received a checked `Str`. |
| `node name.mjs ""` | `Enter a display name` | The string had length zero, so the failure branch ran. |
| `node name.mjs` | `Enter a display name` | The argument was missing, so it failed the string check. |

`pipe` passes the first result unchanged to its next function. That result is tagged `Ok` or `Err`. The second function, `matchResult`, inspects the tag. Its first callback receives a reason on failure and its second receives a value on success. In the success branch, `name.content` is the underlying string. Both failures have the same remedy here, so the command gives them the same message.

## Choose what the check guarantees

Pass a single space and you get a greeting. The rule for `Str` is a length greater than zero. If the application trims names, check the result of trimming. If an empty string is a valid memo, use `asSoftStr`, which accepts it. Naming a variable “name” or “memo” cannot enforce either rule.

A function that already takes a checked name can use it directly. When two different entry points accept outside data, such as an HTTP request and a batch import, they can call the same validator. For records with several fields and several possible errors, see [Validating JSON records](/concepts/validation/).

## Run the TypeScript examples in a checkout

The chapters use Node.js 23.9.0 and packages built from this repository. Run `sh scripts/build.sh` once from the checkout root. Create a working directory under `packages/guide` and save the examples there to resolve the same workspace libraries. Use `node filename.ts` for a regular example and `npx plgg-test .` from that directory for files ending in `.spec.ts`. Modules that another example imports have filenames in their headings.

## Choosing libraries for an application

You can introduce plgg at a single interface. Keep an existing database connection and validate the rows it returns. To make several writes one unit, see [SQL and transactions](/storage/). To share a response model between a server and its client, see [HTTP APIs](/http/).

If a form already displays per-field errors from its schema, keep those diagnostics there. Convert a checked optional field to an `Option` when passing it into code that uses plgg. If its only consumer takes an ordinary string and the validation rule is already enforced, wrapping the string in `Str` only to unpack it adds little. [Representing absence and failure](/concepts/result/)

| When something goes wrong | First value to inspect |
| --- | --- |
| A shared link opens a list without its filter | Compare the query decoded by plgg-router with the initial plgg-view model. [Restoring a view from its URL](/views/) |
| Renaming a heading broke a link in another article | Compare the heading ID emitted by plgg-md with the link target checked by plggpress. [Publishing and updating Markdown](/publishing/) |
| A diagram references an existing node but the connection fails | Read the port types on the sending and receiving ends in the plgg-ir-diagram diagnostic. [Checking diagram sources](/languages/) |
| The model replied with JSON but the next operation cannot run | Compare the value extracted by plgg-kit with the application's acceptance rule. [Model output and execution plans](/model-output/) |
