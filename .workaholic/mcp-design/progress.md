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

## Phase 4 — Optional catalog

- `src/domain/model/{Catalog,Server}.ts` and `src/domain/usecase/{serverDispatch,uriTemplate}.ts` add `definePrompt`/`withPrompt` and `defineResourceTemplate`/`withResourceTemplate`. They advertise registered capabilities in discovery and both legacy handshakes, filter lists and reads through authorization, and validate prompt arguments and the modern `Mcp-Name` mirror. Modern list results carry cache hints. Exact resource URIs take precedence over templates. Simple scalar `{var}` templates decode percent escapes and resolve overlaps in registration order.
- `src/domain/model/UiApp.ts` exports `uiToolMeta`, `uiAppResource`, `withUiExtension`, and the Apps URI, MIME, visibility and resource metadata types and constants. Apps metadata can travel on the resource descriptor and the HTML content item. `packages/plgg-flow/src/mcp.ts` uses the helpers for `draw_flow` and its view and decodes the DSL argument with a plgg caster.
- `src/domain/model/{Client,Meta}.ts` and `src/domain/usecase/connect.ts` expose `RequestOptions.trace`, `TraceContext`, `readTraceContext` and `CallContext.trace`. The three W3C strings travel in request `_meta` in either era. The caller's propagator supplies and interprets the values.
- No deviations from Phase 4. Confirmed catalog, mirror, cache and Apps wire shapes against MCP 2026-07-28 and the local hrns and corpd peer sources. Server MRTR, request-scoped progress/logging, subscriptions and auth metadata remain in Phase 5. The full peer runner and public docs remain in Phase 6. [Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts) · [Resources](https://modelcontextprotocol.io/specification/2026-07-28/server/resources) · [HTTP binding](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) · [Caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching) · [Apps](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx) · [Trace context](https://modelcontextprotocol.io/specification/2026-07-28/basic#meta)

### Gates on Node 24.11.1

All gate commands used `PATH=$HOME/.nodebrew/node/v24.11.1/bin:$PATH`. Prettier used `npm_config_cache=/private/tmp/plgg-mcp-phase4-npm-cache`.

| Command | Final result |
| --- | --- |
| `scripts/tsc-plgg.sh plgg-mcp` | Passed, 0 errors. |
| `cd packages/plgg-mcp && npm test && npm run build` | 87 passed, 0 failed, 0 skipped. Built six JS bundles and declarations. |
| `scripts/gate-vendor-boundary.sh` | 11 self-tests passed, 0 failed. Gate passed across 33 packages. |
| `git ls-files --modified --others --exclude-standard -z packages/plgg-mcp packages/plgg-flow \| xargs -0 npx --yes prettier --write` | 13 files formatted with the package configs. |
| `git ls-files --modified --others --exclude-standard -z packages/plgg-mcp packages/plgg-flow \| xargs -0 npx --yes prettier --check` | 13 checked, 0 failures. |
| `scripts/tsc-plgg.sh plgg-flow` | Passed, 0 errors. |
| `cd packages/plgg-flow && npm test` | 401 passed, 0 failed, 0 skipped. |
| `scripts/tsc-plgg.sh plgg-cms` | Passed, 0 errors. |
| `cd packages/plgg-cms && npm test` | 522 passed, 0 failed, 0 skipped. |
| `cd packages/plgg-flow && npm run build` | Passed. Built 64 JS bundles and declarations. |
| `! rg -n 'node:' packages/plgg-mcp/dist/{index,web}.{es,cjs}.js` | Passed, 0 matches across four bundles. |
| `git diff --check` | Passed. |

The built Flow CLI also passed a June stdio handshake, `tools/list`, an SVG-producing `draw_flow` call, the Apps HTML read, and shutdown.

## Phase 5 — Optional interactive and streams

- `src/domain/model/Mrtr.ts` and `src/domain/usecase/{serverDispatch,serverInput,inputPayload}.ts` add `inputRequired`, `withStateSealer`, and `CallContext.resumed` for modern tools, prompts, and resource reads. `./web` exports `webCryptoStateSealer` and `inMemoryNonceStore` from `src/vendors/webCryptoState.ts`. AES-256-GCM authenticates the principal, method, target, and SHA-256 digest of the canonical arguments. Active authorization is checked on each request. The store atomically consumes an unexpired nonce before a handler resumes. Missing client capabilities return `-32021` with `requiredCapabilities`. Tests completed a two-request call across independent servers and rejected tampering, expiry, replay, principal and target changes, argument changes, and malformed or unsolicited input responses. [MCP MRTR](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr)
- `src/domain/model/ServerStreams.ts`, `src/domain/usecase/serverStreams.ts`, and the Fetch and stdio adapters add `withRequestNotifications`, `CallContext.reportProgress`, and `CallContext.log`. `withSubscriptions` serves authorized filters, sends the acknowledgment first, tags notifications and graceful completion with `subscriptionId`, and cancels the source on client disconnect. `listenSubscriptions` validates the acknowledgment and correlates notifications over HTTP, stdio, and in-process. The existing no-opt-in and legacy transcript tests pass. [MCP progress](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress) · [MCP logging](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/logging) · [MCP subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions)
- `src/domain/usecase/parseWwwAuthenticate.ts` exports `parseWwwAuthenticate`. `src/vendors/protectedResource.ts` exports the RFC 9728 document builder, GET route, and Bearer challenge helper through `./web`. `toMcpFetch` mounts the route when given `protectedResource`. Verified the revision-specific wire behavior against the published specification and compared the local corpd HTTP client and hrns stdio, progress, and HTTP challenge implementations. [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) · [RFC 9728](https://www.rfc-editor.org/rfc/rfc9728.html) · [RFC 9110 authentication](https://www.rfc-editor.org/rfc/rfc9110.html#section-11.3)
- No deviations from `plan.md`. Sealed continuations require a stable verified principal. The Fetch authenticator or stdio process owner supplies that identity. Replicas sharing a key need the same atomic nonce store, with the in-memory implementation scoped to one process. The application decodes form content for its own handler schema. Phase 6 still owns the real-peer runner and public usage docs. Turnkey OAuth and durable store implementations remain deferred.

### Gates on Node 24.11.1

All gate commands used `PATH=$HOME/.nodebrew/node/v24.11.1/bin:$PATH`. Prettier used `npm_config_cache=/private/tmp/plgg-mcp-phase5-npm-cache`.

| Command | Final result |
| --- | --- |
| `scripts/tsc-plgg.sh plgg-mcp` | Passed, 0 errors. |
| `cd packages/plgg-mcp && npm test && npm run build` | 97 passed, 0 failed, 0 skipped. Built six JS bundles and declarations. |
| `scripts/gate-vendor-boundary.sh` | 11 self-tests passed, 0 failed. Gate passed across 33 packages. |
| `git ls-files --modified --others --exclude-standard -z packages/plgg-mcp \| xargs -0 npx --yes prettier --write` | 27 files formatted with the package config, 0 failures. |
| `git ls-files --modified --others --exclude-standard -z packages/plgg-mcp \| xargs -0 npx --yes prettier --check` | 27 files checked, 0 failures. |
| `scripts/tsc-plgg.sh plgg-flow` | Passed, 0 errors. |
| `cd packages/plgg-flow && npm test` | 401 passed, 0 failed, 0 skipped. |
| `scripts/tsc-plgg.sh plgg-cms` | Passed, 0 errors. |
| `cd packages/plgg-cms && npm test` | 522 passed, 0 failed, 0 skipped. |
| `! rg -n 'node:' packages/plgg-mcp/dist/{index,web}.{es,cjs}.js` | Passed, 0 matches across four bundles. |
| `git diff --check` | Passed. |

## Phase 6 — Interop and documentation

- `packages/plgg-mcp/interop/vendors/interop.test.mjs` and the Go standard-library fixture in `interop/go/` add `npm run test:interop`. The runner imports the built `.`, `./web`, and `./node` exports. It verifies native hrns auto fallback, tool listing, a marker read, refusal to read a sibling via `../`, and the shutdown audit event. The corpd fixture checks the June initialize header and reply, empty HTTP 202, a single page with `readOnlyHint`, and `structuredContent` pins over JSON and finite SSE. The runner also calls the built Flow `draw_flow` tool and reads its Apps HTML, then verifies modern plgg HTTP discovery, list and call without `initialize`.
- The package README and both `packages/guide/site/{ja,en}/packages/plgg-mcp.md` pages cover client and server usage, feature tiers, and corpd and hrns setup in both directions. Compared the behavior with local corpd and hrns sources and the published protocol. [MCP versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning) · [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http) · [June HTTP](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports)
- Phase 6 follows `plan.md`. The Node HTTP listener is local to the loopback fixture and drains finite responses. The npm script is the only new entry point for maintainers. The corpd check uses the Go port of the wire client with synthetic credentials. The first run failed when Go tried to write to the default cache under the sandbox. The runner now builds into a disposable cache. Tasks, turnkey OAuth, and the other Deferred items remain outside this plan. The work is ready for review and commit.

### Gates on Node 24.11.1 and Go 1.27.1

All Node commands used `PATH=$HOME/.nodebrew/node/v24.11.1/bin:$PATH`.

| Command                                                                                             | Final result                                                                            |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `scripts/tsc-plgg.sh plgg-mcp`                                                                      | 0 type errors.                                                                          |
| `cd packages/plgg-mcp && npm test && npm run build`                                                 | 97 passed, 0 failed, 0 skipped. Built six JS bundles and declarations.                  |
| `cd packages/plgg-flow && npm run build`                                                            | Built 64 JS bundles and declarations.                                                   |
| `cd packages/plgg-mcp && npm run test:interop`                                                      | 6 passed, 0 failed, 0 skipped, including the Go parent test and its two media subtests. |
| `scripts/gate-vendor-boundary.sh`                                                                   | 11 self-tests passed, 0 failed. Gate passed across 33 packages.                         |
| `scripts/tsc-plgg.sh plgg-flow`                                                                     | 0 type errors.                                                                          |
| `cd packages/plgg-flow && npm test`                                                                 | 401 passed, 0 failed, 0 skipped.                                                        |
| `scripts/tsc-plgg.sh plgg-cms`                                                                      | 0 type errors.                                                                          |
| `cd packages/plgg-cms && npm test`                                                                  | 522 passed, 0 failed, 0 skipped.                                                        |
| `scripts/gate-readme.sh`                                                                            | Passed, 0 missing or broken README links.                                               |
| `gofmt -w packages/plgg-mcp/interop/go/main.go` and `gofmt -l packages/plgg-mcp/interop/go/main.go` | Formatted, 0 files listed.                                                              |
| `git diff --check`                                                                                  | Passed, 0 whitespace errors.                                                            |

Ran both `npx --yes prettier --write` and `npx --yes prettier --check` with the argument list below and `npm_config_cache=/private/tmp/plgg-mcp-phase6-npm-cache`. Five package files passed. The Go fixture uses `gofmt`.

```sh
packages/plgg-mcp/package.json packages/plgg-mcp/README.md packages/plgg-mcp/interop/vendors/interop.test.mjs packages/guide/site/{ja,en}/packages/plgg-mcp.md
```

A disposable checkout layout with the three external peers absent produced 1 pass, 0 failures, and 3 explicit `SKIP` results. All eight README and guide TypeScript snippets type-checked against the built declarations. The four emitted root and web bundles contained zero `node:` imports.
