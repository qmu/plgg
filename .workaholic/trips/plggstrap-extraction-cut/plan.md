---
instruction: "20260708195655"
phase: complete
step: done
iteration: 0
updated_at: 2026-07-09T00:19:14+09:00
---

# Trip Plan

## Initial Idea

20260708195655 — settle the plggstrap package "cut": where to draw the boundary
between the reusable plgg-family engine/theme (stays in this monorepo, consumed
by both plggpress and the extracted plggstrap) and the plggstrap-branded
"Pragmatic" identity + DSL (ships to ../plggstrap). Design-only run with a
pre-build developer pause (developer approves the cut before any build).

## Plan Amendments

- **2026-07-08 (lead)** — Step 1 (concurrent artifacts) complete. Three v1
  artifacts committed: `directions/direction-v1.md` (445c18ad),
  `models/model-v1.md` (04678cfb), `designs/design-v1.md` (752d5dab). A core
  divergence surfaced for the one-turn review to resolve: **package count** —
  Architect proposes TWO packages (`plgg-scheme` + `plgg-ui`), Constructor
  proposes ONE (`plgg-ui`, engine+theme together); and **`--pm-*` design-language
  ownership** — neutral plgg-family infra (Architect v1) vs. owned by the
  extracted plggstrap via a parameterized Theme (Constructor v1 A3, offered as
  the answer to the empty-shell risk). Both agree the identity/DSL/showcase ship
  to ../plggstrap and the dependency direction is upward-only.

- **2026-07-08 (lead)** — Step 2 (one-turn review) complete. Reviews committed:
  `round-1-planner.md` (ff6620d5), `round-1-architect.md` (f5208733),
  `round-1-constructor.md`. **Model v1 drew two "Request revision" votes**
  (Planner + Constructor), both on package count and `--pm` ownership; Direction
  and Design were approved with observations/minor. The team **converged** on one
  resolution, so Step 3 is a concurrent v2 revision round to fix the artifacts to
  it (no escalation needed):
  1. **One `plgg-ui` package** with a `plgg-ui/style` subpath (theme↔runtime
     boundary via subpaths; promotable to a standalone `plgg-scheme` later if a
     real theme-only consumer earns it). Architect conceded (Component↔Form cycle,
     `themeToggle`→`Component/model/interaction` make a clean scheme-only carve
     unbuildable now); doubling packages doubles the cross-repo contract.
  2. **`--pm` via a parameterized `Theme`**: values stay in `plgg-ui/style` as a
     neutral `defaultTheme` (may equal today's monochrome so plggpress is
     byte-identical, D16); plggpress passes that theme explicitly (imports
     `defaultTheme` from `plgg-ui`, never plggstrap); plggstrap owns the `Theme`
     contract + brand + DSL. Constructor corrected his own v1 "move values out".
  3. **Extract-now**: the plggstrap *cluster* (example + site + concept/specs)
     carries the mass; "small package" ≠ "empty extraction"; grow the DSL in
     `../plggstrap`.
  4. **Roadmap**: D13 reversed, D1 refined (framework→plgg-ui,
     design-system→plggstrap), D16 guarded (the `--pm` default lives in plgg-ui;
     do not later relocate it into plggstrap). Re-point 192518 onto plgg-ui;
     decline the plgg-view/style base-token fold (Color-type collision).

## Progress

- [x] planning/artifact-generation — Planner, Architect, Constructor v1 (lead-verified via commits)
- [x] planning/one-turn-review — round-1 reviews committed (ff6620d5, f5208733, + constructor)
- [x] planning/respond-to-feedback — model-v2 (05b1a7c3), design-v2 (00f2e6b6), Planner ACCEPT (cc72e172)
- [x] planning/decomposition — 6 refined tickets committed (9e8e6a13); PAUSED for developer approval
- [x] complete/done — developer APPROVED the cut; build deferred to a later /drive or trip resume

- **2026-07-09 (lead)** — **Developer APPROVED the cut.** The developer chose to
  stop at the design boundary and build later, so this design-only trip is
  complete/done. The design (`designs/design-v2.md`, `models/model-v2.md`) and the
  6-ticket queue stand accepted; no build was started (nothing merged, published,
  or deleted). Resume path: `/drive` the queue (A1 `…195655` → A2 `…000044` →
  A3 `…000045` → B `…195656` → C `…195657`; `…192518` after A1), or resume this
  trip's Coding Phase. The npm-publish of plgg-ui (prerequisite for B) stays a
  surfaced, developer-gated action — never auto-performed.

- **2026-07-09 (carry)** — `/drive` reached ticket B and found the published
  dependency boundary needed a refinement before populating `../plggstrap`.
  `plgg-ui@0.1.0` was the immediate missing npm package, but the local
  `plggpress` package now pulls in CMS/server-side packages (`plgg-content`,
  `plgg-mcp`, `plgg-domain`) that the extracted plggstrap docs site should not
  force-publish. Resume via
  `.workaholic/tickets/todo/a-qmu-jp/20260709103916-resume-plggstrap-publish-boundary.md`.
  That ticket supersedes B's remaining work until the docs-builder boundary is
  settled, then continues B and only then C.

- **2026-07-09 (lead)** — **Developer-approval pause** (the opt-in pre-build
  checkpoint the developer selected at trip start). Decomposition produced the
  refined queue under `.workaholic/tickets/todo/a-qmu-jp/`: A1 `…195655` →
  A2 `…000044` → A3 `…000045` → B `…195656` → C `…195657`; `…192518` re-pointed
  onto plgg-ui, depends_on A1. Each ticket carries the design's Policies + a Trip
  Origin link to `designs/design-v2.md`. Trip is HALTED here pending developer
  approval of the cut; on approval, resume into the Coding Phase (or `/drive` the
  queue). No build has started.

- **2026-07-09 (lead)** — **Consensus reached** (round 2, under the 3-round cap): both
  Model-v1 revision requests accepted → `model-v2.md` (05b1a7c3); `design-v2.md`
  (00f2e6b6) is the fixed decomposition basis; Planner ACCEPTED the resolution
  (cc72e172, two-sided outcome met, no escalation). Plan is FIXED. Fixed sequence:
  A1 (scaffold plgg-ui + verbatim git mv, byte-stable) → A2 (repoint plggpress onto
  plgg-ui[/style], drop plggpress→plggstrap, plggstrap→thin facade) → A3
  (parameterize typed Theme, defaultTheme in plgg-ui, plggstrap owns Theme
  contract/brand) → B (init+populate ../plggstrap on PUBLISHED plgg-ui; npm publish
  a surfaced prerequisite, never auto-performed; split ADR) → C (remove cluster,
  keep plgg-ui, rewire scripts/gates); re-point 192518 onto plgg-ui after A1.
  Per the developer's design-then-pause choice, the trip STOPS after Decomposition
  for developer approval of the cut before any build.
