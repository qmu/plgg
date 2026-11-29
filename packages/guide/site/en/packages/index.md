# Packages

plgg is split into packages; install only what you need. Every package is built on `plgg`'s types and functions, so `Result` and `Option` pass between them as they are.

```plgg-flow
node Plgg at -276 -90 label "plgg"
node Tools at -110 -180 label "parser/kit/cli/test/bundle"
node View at -110 -90 label "view/board/flow"
node Sql at -170 0 label "sql/db-migration"
node Ai at -150 180 label "mcp/token-metering/foundry"
node Ir at 130 -180 label "plgg-ir-*"
node Http at 0 90 label "http/router/server/fetch/auth"
node Matic at 160 -90 label "plggmatic"
node Docs at 160 180 label "md/highlight/plggpress/cms"
Plgg -> Tools
Plgg -> View
Plgg -> Sql
Plgg -> Ai step
Tools -> Ir
Ir -> Matic
View -> Matic
View -> Http
Sql -> Http
Matic -> Docs
Http -> Docs
Ai -> Docs
```

The figure shows the dependency layers. An arrow means its head is built on its tail, and `plgg` at the top left is the base. Packages further along the arrows depend on more of the family, so install only the layers you need.

| Package | Description |
| --- | --- |
| [plgg](/packages/plgg/) | Types, `Option` and `Result`, validation, composition |
| [plgg-http](/packages/plgg-http/) | Types for HTTP requests, responses and errors |
| [plgg-server](/packages/plgg-server/) | HTTP server routing and handlers |
| [plgg-router](/packages/plgg-router/) | Path patterns and query strings |
| [plgg-fetch](/packages/plgg-fetch/) | A typed HTTP client |
| [plgg-auth](/packages/plgg-auth/) | An OIDC identity provider and JOSE (JWK, JWS, JWT) |
| [plgg-sql](/packages/plgg-sql/) | Parameterized SQL, row validation, transactions |
| [plgg-db-migration](/packages/plgg-db-migration/) | Schema migrations |
| [plgg-view](/packages/plgg-view/) | Elm Architecture UIs and server-side rendering |
| [plggmatic](/packages/plggmatic/) | A UI framework of side-by-side columns |
| [plgg-flow](/packages/plgg-flow/) | Showing and editing directed graphs with 3D coordinates |
| [plgg-board](/packages/plgg-board/) | 3D coordinates, cameras and projection |
| [plggpress](/packages/plggpress/) | Static sites from Markdown |
| [plgg-md](/packages/plgg-md/) | A Markdown parser |
| [plgg-highlight](/packages/plgg-highlight/) | Code highlighting |
| [plgg-cms](/packages/plgg-cms/) | Content management and a delivery API |
| [plgg-cli](/packages/plgg-cli/) | Command-line programs |
| [plgg-test](/packages/plgg-test/) | A test runner |
| [plgg-bundle](/packages/plgg-bundle/) | Library builds |
| [plgg-parser](/packages/plgg-parser/) | Parser combinators |
| [plgg-mcp](/packages/plgg-mcp/) | MCP servers |
| [plgg-foundry](/packages/plgg-foundry/) | LLM execution plans and their execution |
| [plgg-token-metering](/packages/plgg-token-metering/) | LLM token counts and cost |
| [plgg-kit](/packages/plgg-kit/) | The gateway to outside libraries for plgg projects |
| [plgg-ir-syntax](/packages/plgg-ir-syntax/) and the other `plgg-ir-*` | Intermediate representations for languages and diagrams (syntax, semantics, diagrams, proofs) |

