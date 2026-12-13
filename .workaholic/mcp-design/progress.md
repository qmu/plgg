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

## Phase 2 — Unified dual-era server

- `src/domain/model/{Server,LegacySession}.ts` and `src/domain/usecase/server*.ts` share request decoding, era selection, validation, authorization, method planning, and result encoding. The root exports `defineServer`, `defineTool`, `defineResource`, and the `withTool`, `withResource`, `withInstructions`, `withDefaultCache`, `withExtensions`, and `withAuthorization` builders. The dispatcher supports modern discovery and per-request metadata, deterministic tool lists, cache hints, and both legacy handshakes. `dispatchMcp`, `handleFrame`, and synchronous `dispatchHttp` use the shared pipeline.
- `src/vendors/webHttp.ts` exports `toMcpFetch` and `RequestAuthenticator` through `./web`. It handles origin and header validation, pre-body authentication, byte limits, JSON and finite SSE, and modern SSE cancellation. Legacy HTTP defaults to stateless operation. `./node` exposes `serveStdio` for bounded newline framing, concurrent IDs and cancellation, `runStdioServer` for existing callers, and the opt-in `inMemoryLegacySessions` store.
- `src/testkit/corpdWireClient.ts` and `src/entrypoints/corpdInterop.spec.ts` exercise corpd's exact June initialize header and reply, initialized notification with HTTP 202, single-page read-only tool list, and correlated calls over JSON and SSE. Verified the protocol against the published references and the local corpd and hrns sources. [MCP 2026-07-28 Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) · [MCP 2025-06-18 lifecycle](https://modelcontextprotocol.io/specification/2025-06-18/basic/lifecycle)
- Phase 2 follows `plan.md`. The synchronous CMS shim still accepts older modern requests that omit client capabilities. The Fetch adapter requires those capabilities on modern requests. The standalone Node HTTP convenience from the Carbon sketch is left for the loopback interop work. Client transports and negotiation, the optional catalog and interactive features, external peer runners, and public docs remain in later phases.

### Gates

| Command | Final result |
| --- | --- |
| `scripts/tsc-plgg.sh plgg-mcp` | Passed, 0 errors. |
| `cd packages/plgg-mcp && npm test && npm run build` | 50 passed, 0 failed, 0 skipped. Built 6 JS bundles and declarations. |
| `scripts/gate-vendor-boundary.sh` | 11 self-tests passed, 0 failed. Gate passed across 33 packages. |
| `git ls-files --modified --others --exclude-standard -z packages/plgg-mcp \| xargs -0 npx --yes prettier --write` | 25 files formatted with the package config. |
| `git ls-files --modified --others --exclude-standard -z packages/plgg-mcp \| xargs -0 npx --yes prettier --check` | 25 files, 0 formatting failures. |
| `scripts/tsc-plgg.sh plgg-flow` | Passed, 0 errors. |
| `cd packages/plgg-flow && npm test` | 401 passed, 0 failed, 0 skipped. |
| `scripts/tsc-plgg.sh plgg-cms` | Passed, 0 errors. |
| `cd packages/plgg-cms && npm test` | 522 passed, 0 failed, 0 skipped. |
| `git diff --check` | Passed. |

The build, type checks, boundary gate, and final test runs used Node 24.11.1. The initial CMS run on the shell's default Node 23.9.0 reported 80 failures because CMS requires SQLite FTS5 from Node 24. Prettier ran through the shell's default npm after npm under Node 24 reported a cache write error. The ESM and CommonJS entrypoint checks, portability scan of the four root and web bundles, and built Flow CLI June handshake, tool listing, Apps resource read, and shutdown smoke check all passed.

## Phase 3 — Dual-era client

- `src/domain/model/{Client,Catalog}.ts` and `src/domain/usecase/{connect,client*,inProcess}.ts` add the portable `connect` and `connectInProcess` APIs, `discover`, `close`, tool calls and bounded catalog pagination, resource list/read/templates, and prompt list/get. They handle auto and exact-version pins, per-request metadata, typed failures, TTL caching with authorization-scoped private entries, bounded MRTR for form elicitation, roots and basic sampling, and legacy reverse requests.
- `src/vendors/webClient.ts` adds `connectHttp` and `httpTransport` through `./web`, with bounded JSON and SSE reads, schema-derived parameter mirrors and explicit hints, abort, legacy session expiry, and 401 challenges. The root exports `AuthProvider`, `staticHeadersAuth`, and `bearerTokenAuth`. `src/vendors/{stdioClient,stdioLines}.ts` adds `connectStdio` and `stdioTransport` through `./node`, with an environment allowlist, shared bounded framing, cancellation, and subprocess reaping.
- `eraMatrix.spec.ts` covers the dual-era server, June-only and November-only peers, corpd and hrns fallback shapes, explicit version counteroffers and split HTTP+SSE. The vendor specs cover transport behavior and an optional native hrns initialize/list smoke test. Verified against local corpd and hrns sources and the published specifications. [Version negotiation](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning) · [HTTP binding](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) · [MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr) · [Caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching)
- Phase 3 follows `plan.md`. HTTP era hints are reused for anonymous transports by endpoint and Fetch implementation so credential contexts stay isolated. For bare 400/404/405 responses after both POST attempts, `LegacyHttpSseUnsupported` is an endpoint classification based on status. The 401 hook receives the raw challenge and leaves reissue decisions to the caller. The optional server catalog, server MRTR and streams, challenge parsing and protected-resource metadata, full real-peer runner, and public docs remain in their planned later phases.

### Gates on Node 24.11.1

| Command | Final result |
| --- | --- |
| `scripts/tsc-plgg.sh plgg-mcp` | Passed, 0 errors. |
| `cd packages/plgg-mcp && npm test && npm run build` | 80 passed, 0 failed, 0 skipped. Built six JS bundles and declarations. |
| `cd packages/plgg-mcp && HRNS_BIN=/private/tmp/plgg-mcp-phase3-npm-cache/missing-hrns npm test` | 79 passed, 0 failed, 1 skipped. |
| `scripts/gate-vendor-boundary.sh` | 11 self-tests passed, 0 failed. Gate passed across 33 packages. |
| `git ls-files --modified --others --exclude-standard -z packages/plgg-mcp \| xargs -0 npx --yes prettier --write` | 22 package files formatted with the package config. |
| `git ls-files --modified --others --exclude-standard -z packages/plgg-mcp \| xargs -0 npx --yes prettier --check` | 22 files checked, 0 failures. |
| `scripts/tsc-plgg.sh plgg-flow` and `cd packages/plgg-flow && npm test` | 0 type errors. 401 passed, 0 failed, 0 skipped. |
| `scripts/tsc-plgg.sh plgg-cms` and `cd packages/plgg-cms && npm test` | 0 type errors. 522 passed, 0 failed, 0 skipped. |
| `git diff --check` | Passed. |

The six ESM and CommonJS entrypoint export checks and four emitted root and web bundle portability checks passed.
