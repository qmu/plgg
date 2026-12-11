---
manager: quality-manager
last_updated: 2026-02-26T04:19:52+09:00
---

# Quality

The quality manager's territory spans type correctness, test coverage, formatting consistency, and CI enforcement across all packages in the plgg monorepo (`plgg`, `plgg-kit`, `plgg-foundry`).

## Type Escape Prohibition

**Bounds**: No use of `as`, `any`, or `@ts-ignore` as a solution to type errors in any TypeScript source file across all packages.

**Rationale**: These escape hatches bypass the strict TypeScript compiler settings that are the project's primary correctness guarantee. Once permitted, they erode the type safety invariants that the entire library design depends on.

**Affects**: All leader agents modifying TypeScript source files (quality-lead, any implementation leader).

**Criterion**: A source file is compliant if `git grep -n 'as any\|@ts-ignore\| as .*[A-Z]' packages/` returns no results in project source directories. `tsc --noEmit` must exit 0. Compliant if both conditions hold.

**Review trigger**: Revisit if a new TypeScript major version introduces safer alternatives (e.g., `satisfies` operator already exists; any future constructs should be evaluated before adding exceptions).

---

## TypeScript Strict Mode

**Bounds**: All packages must maintain the full strict compiler flag set defined in `packages/plgg/tsconfig.json`. No flag in this set may be removed or set to `false`. The set includes: `strict`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `exactOptionalPropertyTypes`, `allowUnreachableCode: false`, `allowUnusedLabels: false`, `allowJs: false`, `isolatedModules`, `erasableSyntaxOnly`.

**Rationale**: Consistent strict mode across packages ensures that types are portable between `plgg`, `plgg-kit`, and `plgg-foundry` without silent coercion. Allowing relaxed flags in one package creates boundary mismatches.

**Affects**: quality-lead, any leader modifying `tsconfig.json` files.

**Criterion**: Compliant if `diff packages/plgg/tsconfig.json packages/plgg-foundry/tsconfig.json` and `diff packages/plgg/tsconfig.json packages/plgg-kit/tsconfig.json` show no differences in `compilerOptions` flags (path-specific fields like `paths`, `rootDir`, `outDir` are excluded).

**Review trigger**: Revisit when TypeScript releases a new flag that becomes part of `strict` or that the project adopts.

---

## Test Coverage Thresholds

**Bounds**: All packages (`plgg`, `plgg-foundry`, `plgg-kit`) must configure vitest coverage thresholds of at minimum 90% for statements, branches, functions, and lines. The `plgg` package already enforces this in `packages/plgg/vite.config.ts`. `plgg-foundry` and `plgg-kit` are currently unconstrained.

**Rationale**: Unconstrained coverage in satellite packages (`plgg-kit`, `plgg-foundry`) creates an asymmetric quality bar. Changes to these packages can regress without any automated signal.

**Affects**: quality-lead, test-lead.

**Criterion**: Compliant if `packages/plgg-foundry/vite.config.ts` and `packages/plgg-kit/vite.config.ts` each contain a `thresholds` block with `statements`, `branches`, `functions`, and `lines` all set to at least 90, AND `npm run coverage` exits 0 in each package.

**Review trigger**: Revisit after the `Abstracts/Principals` and `Abstracts/Servables` coverage exclusion issue in `plgg` is resolved. Consider whether 90% remains the appropriate floor or should increase.

---

## Coverage Scope Exclusions

**Bounds**: Abstract interface-only files that contain no executable statements (e.g., `Abstracts/Principals/*.ts`, `Abstracts/Servables/*.ts` in `plgg`) must be listed in the coverage `exclude` array in `vite.config.ts`. They must not be counted against threshold compliance.

**Rationale**: Interface-only TypeScript files produce 0% coverage by definition because there is no executable code. Including them causes the coverage report to fail thresholds for `plgg` currently (statements and lines at 89.81% vs. 90% threshold), which is a false signal about test quality.

**Affects**: quality-lead, test-lead.

**Criterion**: Compliant if `npm run coverage` exits 0 in `packages/plgg` AND all files with 0% coverage in the report are files that contain only type-level constructs (interfaces, type aliases, abstract declarations with no implementation).

**Review trigger**: Revisit whenever a new abstract-only module is added to any package, to ensure the exclusion list remains complete.

---

## CI Test Scope

**Bounds**: The CI workflow `run-tests.yml` must execute tests for all packages that have a test suite. Currently, only `packages/plgg` is tested in CI. `packages/plgg-kit` and `packages/plgg-foundry` are unconstrained — their tests are not run in CI.

**Rationale**: Changes to `plgg-kit` or `plgg-foundry` can break their own test suites without any CI signal. The absence of CI coverage for these packages means regressions are only detected locally.

**Affects**: quality-lead, test-lead.

**Criterion**: Compliant if `.github/workflows/run-tests.yml` contains steps that install dependencies and run `npm test` for each of `packages/plgg`, `packages/plgg-kit`, and `packages/plgg-foundry`.

**Review trigger**: Revisit when `plgg-foundry` test suite depends on external services (e.g., LLM APIs); decide whether to run with mocks or skip in CI.

---

## Formatting Enforcement

**Bounds**: Prettier configuration (`printWidth: 50`, `semi: true`, `singleQuote: false`, `trailingComma: "all"`, `bracketSameLine: false`) is consistent across all packages and must not diverge. Automated enforcement mechanism is currently unconstrained — no CI check or pre-commit hook enforces formatting.

**Rationale**: Prettier is configured consistently across three `.prettierrc.json` files but is never checked automatically. Formatting drift will occur silently.

**Affects**: quality-lead.

**Criterion**: Compliant once one of the following is true: (a) `prettier --check` runs in CI on all package source directories and exits 0, OR (b) a pre-commit hook runs `prettier --write` on staged files. Currently: not compliant (no automated check exists).

**Review trigger**: Revisit when a pre-commit hook framework (e.g., husky + lint-staged) is introduced to the project, or when a CI formatting check is added.

---

## Page Weight of plggpress Sites

**Bounds**: A page plggpress builds carries only what is its own. The kit stylesheet is never inlined: the build prunes it to the classes the site uses, minifies it and serves it as one content-hashed file, `assets/pm.<hash>.css`. Every inline script that two or more pages carry is served the same way as `assets/pm.<hash>.js`. `_headers` marks `assets/pm.*` as immutable. Styles that must stay inline (an island's sheet, which column joining copies between pages, and the page's atomic rules) are minified. Pruning and minifying never change how a page looks.

**Rationale**: Before 2026-12-09 every guide page inlined the full 80KB kit sheet and 41KB of shared scripts, so one page weighed 233KB (gzip 44KB) and the ja guide 9.2MB of HTML. Shared bytes in a cached file are fetched once per site instead of once per page (PR #288).

**Affects**: Any change to plggpress's build (`framework/Build/usecase/shareAssets.ts`, `writeSharedAssets.ts`), its shell (`theme/shell.ts`), or plggstrap's stylesheet and runtime scripts.

**Criterion**: After `SITE_LOCALE=ja npx plggpress build --config site.config.ts --contentDir site/ja --outDir dist` in `packages/guide`, all of the following hold:
- No built page contains `data-shared-sheet`: `grep -rl data-shared-sheet dist --include='*.html'` prints nothing.
- `dist/assets/` holds exactly one `pm.*.css`.
- `dist/_headers` has the `/assets/pm.*` rule with `immutable`.
- No page exceeds 160KB. The baseline on 2026-12-10 was 150KB for `packages/plgg/`, and 96KB (gzip 16KB) for `concepts/match/`.
- The `shareAssets` specs pass in plggpress, including those for comments holding a quote, `:is()` choices, and classes a script builds from the kit prefix.
- When pruning or minifying changes, compare the computed style of every element outside the diagram island against production, at 1280px and 420px, on the home, a package and a concept page. Expect no difference.

**Review trigger**: Revisit if column joining starts importing the main stylesheet, if plgg-bundle gains code splitting, or if a page passes 160KB.

---

## Island Bundle Weight

**Bounds**: plgg-bundle shrinks what it bundles without a minifier dependency and without renaming. Each module goes through `vendors/squeeze.ts`, which uses the TypeScript scanner already in the toolchain to drop whitespace the meaning does not need. It keeps token text, strings, templates, and every line break that may end a statement. The plgg-flow island reads plggstrap only through its subpath entries (`plggstrap/hooks`, `plggstrap/component/*`), never through the root barrel, which would inline the whole framework.

**Rationale**: The island was 2.1MB (gzip 403KB). The barrel import and unsqueezed modules made up over half of that (PR #288). plgg-bundle's dependency policy rejects an external minifier.

**Affects**: plgg-bundle (`vendors/transpiler.ts`, `vendors/squeeze.ts`, `domain/usecase/externalsTable.ts`), and any package that ends up inside an island (plgg-ir-diagram, plgg-flow, plgg-board, plgg-view, plggstrap).

**Criterion**: All of the following hold:
- `packages/plgg-bundle/package.json` lists only `typescript` under `dependencies`.
- `git grep -l 'from "plggstrap";' -- 'packages/plgg-ir-diagram/src/*.ts' ':!*.spec.ts'` prints nothing.
- The guide's `dist/assets/islands/plgg-flow.*.js` is at most 1.1MB. The baseline on 2026-12-10 was 991KB.
- The `squeeze` spec passes in plgg-bundle.

**Review trigger**: Revisit when plgg-bundle gains code splitting. The viewer and the editor could then load apart.

---

## Highlighted Code Markup

**Bounds**: plgg-highlight emits one span per run of one colour. Neighbouring tokens of one kind share a span. Identifier and plain text, which no stylesheet colours, are bare text. Every class it emits is one plggstrap themes.

**Rationale**: Per-token spans, with `tok-plain` spans around whitespace, were about a fifth of a code-heavy page (PR #288).

**Affects**: plgg-highlight (`Render/usecase/highlight.ts`), and plggstrap's syntax palette (`Style/model/syntax.ts`).

**Criterion**: The plggpress spec "every class the highlighter emits is one plggstrap themes" (`theme/syntaxSeam.spec.ts`) passes. No built guide page outside the plgg-highlight reference contains `class="tok-plain"` or `class="tok-identifier"`.

**Review trigger**: Revisit if plggstrap starts colouring identifiers.

---

## No Client Names in the Public Repository

**Bounds**: plgg is public. No branch name, commit message, file, comment, spec name, PR title or body, or published package names a client or internal project.

**Rationale**: On 2026-12-10, a branch name and README, comment and spec text named client projects. PR #289 removed them from main.

**Affects**: Every agent and contributor that branches, commits, pushes or publishes in this repository.

**Criterion**: The repository-wide search for the client names held in the maintainers' private list returns nothing on `origin/main`. Branch names describe the plgg change itself.

**Review trigger**: Revisit when the private list of names changes.

---

## Unconstrained by Design

The following areas were analyzed and found to have no constraint, intentionally documented as unconstrained at this time:

- **Code linting (ESLint/Biome)**: No linter is configured. TypeScript strict mode serves as the primary static analysis layer. Adding a linter is not constrained — teams may introduce one independently.
- **Dependency vulnerability scanning**: No `npm audit` runs in CI. This is unconstrained; teams may add it to CI workflows.
- **Accessibility**: Not applicable to this library project (no UI components).
- **Performance budgets**: plggpress page weight and the island bundle are bounded above (Page Weight of plggpress Sites, Island Bundle Weight). They are not yet measured in CI, and other bundles stay unconstrained.
- **Documentation completeness**: PR template checklists are manual. No automated documentation linting. Unconstrained.
- **CI trigger on every PR push**: The `ci-testing` label requirement means CI does not run on all PR pushes. This is unconstrained — the current model is intentional (review-gated CI) but not formally decided as a constraint.
