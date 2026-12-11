THE MOST IMPORTANT RULE - `as` `any`, and `ts-ignore` is STRICTLY PROHIBITED as a solution to type errors under any circumstances.

This repository works under the workaholic engineering standards: the rules live in the `workaholic:workaholify` gateway skill and the pillar policy skills it names — refer there, never copy rules into this file.

* Fix compilation error with `scripts/tsc-plgg.sh` (one package). `node scripts/typecheck.ts` is the whole-repo gate — one spawned `tsc -p --noEmit` per package (each package's own declared TypeScript: TS7 native for most, TS6 for plgg-bundle/plgg-test), full check every run in a bounded process pool; pass package names to narrow it, `--jobs N` to pin concurrency. Package `test` scripts no longer run `tsc`.
* Test with `scripts/test-plgg.sh`.
* Format with Prettier; every package carries its own `.prettierrc.json` (`printWidth: 50`) — don't hand-pack onto fewer lines.
* House coding style (type-driven design, Option/Result, exhaustive `match`, the no-escape-hatch rule) lives in the `plgg-coding-style` skill — follow it when writing any `packages/` TypeScript.

## The plggstrap reference (dev environment)

`packages/plggstrap` is the family's horizontal-orientation UI framework; `packages/plggstrap-example` is its reference (demo1). Develop the reference with hot reload:

* Serve: `cd packages/plggstrap-example && npm run dev` → `http://localhost:51820` (plgg-bundle dev server; `bundle.config.ts` carries the `dev` section — port 51820, watch `src`, allowed hosts `localhost`, `plggstrap-reference.qmu.dev`, and `plggstrap-reference.qmu.dev` during rollout). An edit under `src/` rebuilds and the browser reloads over SSE.
* Live at `https://plggstrap-reference.qmu.dev` through the shared `qmu-dev` tunnel.
* Build the exhibit: `cd packages/plggstrap-example && npm run build`.
* **No one-off UI outside plggstrap.** A UI part exists once, as a standardized plggstrap component with its sheet in the guide (`packages/plggstrap-example`). A package that builds on plggstrap styles nothing of its own: when a part is missing, add it to plggstrap first (component, the two CSS halves, spec, guide sheet), then use it. `scripts/gate-no-adhoc-ui.sh` enforces this against the shrinking list in `scripts/adhoc-ui-allowlist.txt`.
* plggstrap publishes to npm **from this repo** (starting at 0.7.0; `repository` is `qmu/plgg`); publishing is a gated release step. The direction and acceptance live in the `grow-plggmatic-as-the-reference-framework` mission.
