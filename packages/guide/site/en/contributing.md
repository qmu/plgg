# Contributing

plgg's source is on [GitHub](https://github.com/qmu/plgg). All packages live in one repository (a monorepo).

## Setup

```sh
git clone https://github.com/qmu/plgg.git
cd plgg
npm install
sh scripts/build.sh
```

The packages depend on each other, so build them all first. After changing `packages/plgg`, run `npm run build` in that package; other packages do not see new functions until it is rebuilt.

## Checks

| Command | What it does |
| --- | --- |
| `node scripts/typecheck.ts` | Typecheck every package |
| `node scripts/typecheck.ts plgg-sql` | Typecheck one package |
| `scripts/test-plgg.sh` | Run the tests |
| `npx prettier --check .` | Check formatting |

Running the tests does not typecheck. Run the typecheck separately.

## Coding conventions

- Never silence a type error with `as`, `any` or `@ts-ignore`. Narrow with guards, casters or `instanceof`.
- No `null` or `undefined` in domain code; use `Option`.
- No `throw` in domain code; return a `Result`.
- No classes, no methods on data, no method chains. Write data and functions, joined with `pipe`.
- Write a function as one expression where you can. Use `let` and loops only where they cannot be avoided, such as DOM work, and say why in a comment.
- Prettier's `printWidth` is 50. Code gets tall; do not pack it by hand.

## This site

The source of this site is `packages/guide`: Japanese in `site/ja`, English in `site/en`.

```sh
cd packages/guide
npm run dev     # dev server
npm run build   # build
```

Before building, every TypeScript and JavaScript code block on the pages is extracted, typechecked and run. An example that does not work fails the build. A code block under a filename heading (`### \`todo-api.ts\``) can be imported by that name from other examples in the same language.
