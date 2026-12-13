## Phase 1 — Wire layer and layout

- `packages/plgg-mcp/src/domain/model/` exposes JSON casters, the four `RpcMessage` variants, protocol versions and eras, request metadata and result tags, cache policies, MCP errors, capabilities and extensions, content blocks and tool results.
- `src/domain/usecase/` exposes `parseFrame`, `serializeFrame`, the UTF-8 Base64 sentinel codec, schema-driven header mirror compilation/build/verification, and incremental SSE framing. The compatibility frame handler skips notifications, and the compatibility HTTP dispatcher uses the portable sentinel codec.
- `package.json`, `bundle.config.ts`, and `src/entrypoints/` publish 0.2.0 with portable `.` and `./web` entries and `runStdioServer` at `./node`. Flow's CLI uses the Node entry. The module graph spec now checks portability from `src/vendors/`.
- Verified the wire shapes against the [published MCP spec](https://modelcontextprotocol.io/specification/2026-07-28), its [schema](https://modelcontextprotocol.io/specification/2026-07-28/schema), and the local corpd and hrns sources. The mirror tests cover corpd's June header on initialize and hrns's headerless initialize.
- No deviations from Phase 1. The requested file scope leaves the workspace lockfile recording 0.1.1 until it can be refreshed separately. Phase 2 owns exact June negotiation in the server, the unified dispatcher and Fetch and stdio adapters. Client wiring, optional features and real-peer interop remain in the later phases.

### Gates

| Command                                                                                | Final result on Node 24.11.1                                                 |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `scripts/tsc-plgg.sh plgg-mcp`                                                         | Passed, 0 errors                                                             |
| `cd packages/plgg-mcp && npm test && npm run build`                                    | 40 passed, 0 failed, 0 skipped. Build emitted 6 JS bundles and declarations. |
| `scripts/gate-vendor-boundary.sh`                                                      | 11 self-tests passed, 0 failed. Gate passed across 33 packages.              |
| `npx --yes prettier --write` and `npx --yes prettier --check` on touched package files | 35 files, 0 formatting failures. Package configs detected automatically.     |
| `scripts/tsc-plgg.sh plgg-flow`                                                        | Passed, 0 errors                                                             |
| `cd packages/plgg-flow && npm test`                                                    | 401 passed, 0 failed, 0 skipped                                              |
| `scripts/tsc-plgg.sh plgg-cms`                                                         | Passed, 0 errors                                                             |
| `cd packages/plgg-cms && npm test`                                                     | 522 passed, 0 failed, 0 skipped                                              |

Flow's initial run reported 24 spec load failures from missing dependency
builds. CMS reported 78 spec load failures initially and 16 before
`plgg-ir-diagram` was built. Both passed against the final MCP build after
building the missing dependencies. The ESM and CommonJS export checks,
portability scan of all four root and web bundles, and built Flow CLI stdio
smoke check also passed.
