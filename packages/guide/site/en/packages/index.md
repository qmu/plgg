# Packages

plgg is split into packages; install only what you need. Every package is built on `plgg`'s types and functions, so `Result` and `Option` pass between them as they are.

| Package | Description | Page |
| --- | --- | --- |
| `plgg` | Types, `Option` and `Result`, validation, composition | [plgg](/packages/plgg/) |
| `plgg-http` | Types for HTTP requests, responses and errors | [Server and client](/packages/server/) |
| `plgg-server` | HTTP server routing and handlers | [Server and client](/packages/server/) |
| `plgg-router` | Path patterns and query strings | [Server and client](/packages/server/) |
| `plgg-fetch` | A typed HTTP client | [Server and client](/packages/server/) |
| `plgg-auth` | An OIDC identity provider and JOSE (JWK, JWS, JWT) | — |
| `plgg-sql` | Parameterized SQL, row validation, transactions | [Databases](/packages/sql/) |
| `plgg-db-migration` | Schema migrations | [Databases](/packages/sql/) |
| `plgg-view` | Elm Architecture UIs and server-side rendering | [User interfaces](/packages/view/) |
| `plggmatic` | A UI framework of side-by-side columns | [User interfaces](/packages/view/#plggmatic) |
| `plgg-flow` | Showing and editing directed graphs with 3D coordinates | [User interfaces](/packages/view/#plgg-flow) |
| `plgg-board` | 3D coordinates, cameras and projection | [User interfaces](/packages/view/#plgg-flow) |
| `plggpress` | Static sites from Markdown | [Documents and sites](/packages/docs/) |
| `plgg-md` | A Markdown parser | [Documents and sites](/packages/docs/#plgg-md) |
| `plgg-highlight` | Code highlighting | [Documents and sites](/packages/docs/#plgg-highlight) |
| `plgg-cms` | Content management and a delivery API | [Documents and sites](/packages/docs/#plgg-cms) |
| `plgg-cli` | Command-line programs | [Developer tools](/packages/tools/) |
| `plgg-test` | A test runner | [Developer tools](/packages/tools/#plgg-test) |
| `plgg-bundle` | Library builds | [Developer tools](/packages/tools/#plgg-bundle) |
| `plgg-parser` | Parser combinators | [Developer tools](/packages/tools/#plgg-parser) |
| `plgg-mcp` | MCP servers | [AI](/packages/ai/) |
| `plgg-foundry` | LLM execution plans and their execution | [AI](/packages/ai/#plgg-foundry) |
| `plgg-token-metering` | LLM token counts and cost | [AI](/packages/ai/#plgg-token-metering) |
| `plgg-kit` | The gateway to outside libraries for plgg projects | — |
| `plgg-ir-*` | Intermediate representations for languages and diagrams (syntax, semantics, diagrams, proofs) | — |

For packages without a page, see [each package's README on GitHub](https://github.com/qmu/plgg/tree/main/packages).
