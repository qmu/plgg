# Getting started with plgg

Read a display name from a command-line argument. If the name is present, print a greeting. If it is missing or empty, prompt for a name. The plgg function `asStr` checks the argument and returns either a nonempty string wrapped in a `Str` or a reason for failure. The caller uses that result to choose a message.

## Run a check

In a Node.js project, run `npm install plgg` and save the following as `name.mjs`. Try the three invocations in the table below.

### `name.mjs`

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

`pipe` passes the first result unchanged to its next function. That result is tagged `Ok` or `Err`. The second function, `matchResult`, inspects the tag. Its first callback receives a reason on failure and its second receives a value on success. In the success branch, `name.content` is the underlying string. Both an omitted argument and an empty string yield an `InvalidError`. Both have the same remedy here. To print usage instructions only when the argument is omitted, check `process.argv[2] === undefined` before validating.

## Try a name that contains only a space

Pass a single space and you get a greeting. The rule for `Str` is a length greater than zero. To prompt again for a name made entirely of spaces, change `process.argv[2]` in the example to `process.argv[2]?.trim()`. A space becomes an empty string and an omitted argument still reaches the check as `undefined`. If an empty string is a valid memo, use `asSoftStr`, which accepts it.

A function that already takes a checked name can use it directly. When two different entry points accept outside data, such as an HTTP request and a batch import, they can call the same validator. For records with several fields and several possible errors, see [Validating JSON records](/concepts/validation/).

## Run the TypeScript examples in a checkout

The chapters use Node.js 23.9.0 and packages built from this repository. Run `sh scripts/build.sh` once from the checkout root. Create a working directory under `packages/guide` and save the examples there to resolve the same workspace libraries. Use `node filename.ts` for a regular example and `npx plgg-test .` from that directory for files ending in `.spec.ts`. To edit the examples from this edition, run `npm run check:examples -- --keep en` in `packages/guide`. After checking and running the code it prints the directory containing the files. Try the commands above with its copy of `name.mjs`.

## Choosing libraries for an application

You can introduce plgg at a single interface. Keep an existing database connection and validate the rows it returns. To make several writes one unit, see [SQL and transactions](/storage/). To share a response model between a server and its client, see [HTTP APIs](/http/).

If a form already displays per-field errors from its schema, keep those diagnostics there. Convert a checked optional field to an `Option` when passing it into code that uses plgg. If its only consumer takes an ordinary string and the validation rule is already enforced, wrapping the string in `Str` only to unpack it adds little. [Representing absence and failure](/concepts/result/)

| When something goes wrong | First value to inspect |
| --- | --- |
| A write starts even when validation fails | Compare when the write is called with when its function is passed to `proc`. [Sequencing asynchronous work](/concepts/async/) |
| A spec passes but a consumer cannot import the function | Inspect the public entry point and the built package. [Verifying a public API change](/contributing/conventions/) |
| A shared link opens a list without its filter | Compare the query decoded by plgg-router with the initial plgg-view model. [Restoring a view from its URL](/views/) |
| Renaming a heading broke a link in another article | Compare the heading ID emitted by plgg-md with the link target checked by plggpress. [Publishing and updating Markdown](/publishing/) |
| A diagram references an existing node but the connection fails | Read the port types on the sending and receiving ends in the plgg-ir-diagram diagnostic. [Checking diagram sources](/languages/) |
| The model replied with JSON but the next operation cannot run | Compare the value extracted by plgg-kit with the application's acceptance rule. [Checking model replies and plans](/model-output/) |
