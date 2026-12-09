#!/bin/sh -eu
REPO_ROOT=$(git rev-parse --show-toplevel) && cd $REPO_ROOT

# Gate: no DIRECT vite — the canonical gate, shared verbatim with the
# run-tests CI workflow (scripts/gate-vite.sh) so it can't drift.
./scripts/gate-vite.sh

# Gate: no happy-dom — shed for plgg-test's in-house DOM environment. Same
# shared-with-CI canonical gate (scripts/gate-happy-dom.sh).
./scripts/gate-happy-dom.sh

# Gate: every package is documented and linked top-to-bottom — presence, the
# root README index, back-links, and no dead links (scripts/gate-readme.sh).
./scripts/gate-readme.sh

# Gate: every branch story is reachable from the stories index. That index is
# report-maintained rather than generated (a story's description is editorial),
# so a /report run that writes the story and forgets the entry drifts silently
# — which it did, eight times (scripts/gate-stories-index.sh).
./scripts/gate-stories-index.sh

# Gate: the guide dev container's three provisioning lists (entrypoint installs,
# compose volumes, build.sh) stay consistent and cover plggpress's deps, so they
# can't silently drift (scripts/gate-guide-deps.sh).
./scripts/gate-guide-deps.sh

# Gate: the vendor-boundary policy — a third-party import (node:*, the tsc API,
# any bare non-plgg specifier) may appear in PRODUCTION code only under a
# package's vendors/ or entrypoints/. Unexempted violations OR stale exemptions
# fail (scripts/gate-vendor-boundary.sh; exemptions in
# scripts/vendor-boundary-exemptions.txt).
./scripts/gate-vendor-boundary.sh

# Gate: plggmatic owns the `pm-*` namespace, and a consumer names one of its
# hooks by IMPORT or not at all — a class name a consumer types is a contract no
# compiler checks (scripts/gate-framework-names.sh).
./scripts/gate-framework-names.sh

# Gate: no one-off UI outside plggmatic — a UI part exists once, as a
# standardized plggmatic component. A UI package that defines a class of its
# own in a stylesheet fails here unless the class is in the shrinking list of
# what was already there (scripts/gate-no-adhoc-ui.sh,
# scripts/adhoc-ui-allowlist.txt).
./scripts/gate-no-adhoc-ui.sh

# Gate: the repository's own TS tooling scripts (scripts/*.ts — the publish
# preflight and its pure helpers) typecheck strictly and their unit tests pass.
# They run under Node's native type-stripping; the typecheck uses the
# TypeScript the workspace install hoists to the ROOT node_modules
# (bootstrapped by the vendor-boundary gate above). No `as`/`any` escape hatch
# survives this.
node "$REPO_ROOT/node_modules/typescript/bin/tsc" -p scripts/tsconfig.json
node --test scripts/*.spec.ts

# Build all dists first (in dependency order) so every package below can resolve
# its `file:` dependencies' built output.
./scripts/build.sh

# qmu/plgg#155: real npm install, two builds in the same consumer, with
# missing/symlink/file/directory entries in the retired relocation cache.
node --test "$REPO_ROOT/scripts/bundle-repeat-build.spec.mjs"

# Prove the post-publish plgg-bundle check against a real packed install.
node --test scripts/smokeBundle.spec.mjs

# Packed library consumer: TS7 declaration compiler / nested TS6 JS API.
./scripts/gate-bundle-declarations-consumer.sh

# Gate: plgg-bundle's published bin resolves ITS OWN nested typescript under a
# real npm-consumer layout, not the consumer's conflicting top-level one
# (qmu/plgg#156), and rebuilds cleanly on a second invocation (qmu/plgg#155)
# — scripts/gate-bundle-npm-consumer.sh. MUST run after build.sh: it packs
# and runs the just-built packages/plgg-bundle/dist.
./scripts/gate-bundle-npm-consumer.sh

# Gate: the plgg-test scheduler behaves identically on Node, Deno and Bun — the
# constraint that ruled out `worker_threads` in favour of promises and child
# processes. Runs the scheduler for real on every runtime present; Deno and Bun
# are optional (skipped with a note when absent), Node is not
# (scripts/gate-cross-runtime.sh).
#
# MUST run AFTER build.sh, not with the gates above: it executes the scheduler
# from source, which imports `plgg` and therefore resolves
# packages/plgg-test/node_modules/plgg/dist/index.es.js. A developer's tree
# already carries that dist from an earlier run, so placing it with the gates
# passed locally and failed on the clean runner with ERR_MODULE_NOT_FOUND —
# the sibling-dist masking class this repository keeps rediscovering.
./scripts/gate-cross-runtime.sh

# Gate: the REAL public npm tarball for `plgg` installs and transpiles on
# Node 24 against a consumer's own typescript@7 — distinct from PR #165's
# plgg-bundle npm-consumer gate above (different package, different Node
# major, the live registry instead of a local `npm pack`). Runs for real
# only under CI or an explicit opt-in; see the script header for why
# (scripts/gate-public-tarball-node24.sh).
./scripts/gate-public-tarball-node24.sh

# The verification phase: the whole-repo typecheck gate plus every package's
# suite, fanned out across processes through the one canonical runner.
#
# This replaced two things. The `tsc --noEmit &&` prefix on each package's
# `test` script meant 38 cold `tsc` programs (50.9 s measured), each re-parsing
# lib.d.ts and @types/node from scratch; tests RUN via native type-stripping and
# never needed tsc, so typecheck is now ONE gate (scripts/typecheck.ts — one
# spawned `tsc -p --noEmit` per package, each with its own config and its own
# declared TypeScript, so a node-only package still cannot see DOM; since the
# TS7 split there is no shared API-level type graph). And this block used to be 37
# `./scripts/test-<pkg>.sh` lines run strictly one after another; they are now a
# bounded process pool in scripts/runTests.ts, with the typecheck gate as one
# more job in the same pool so it overlaps the suites instead of leaving three
# cores idle. Measured on this 4-core box: 228.5 s → 33.8 s, and the runner
# prints the phase wall clock on every run.
#
# The per-package `./scripts/test-<pkg>.sh` scripts still exist for running one
# package by hand; check-all just no longer enumerates them.
#
# COVERAGE: pass --coverage to this script to run the phase with the four-metric
# >90% gate. It is NOT on by default — collection plus its fold measured 57% of
# the entire phase, all of it paid on the command developers run before every
# commit. Run `./scripts/check-all.sh --coverage` before a release.
node "$REPO_ROOT/scripts/runTests.ts" --typecheck ${1:+"$1"}

# Record a same-session green stamp. `set -e` means this line is reached only
# when every gate/build/test above passed, so it captures the tracked
# working-tree digest this run just certified. publish-npm.sh auto-skips its
# own gate when this stamp still matches the tree (invalidated by any tracked
# edit), so SKIP_GATE stops being something a human must remember.
node "$REPO_ROOT/scripts/gateStamp.ts" write
