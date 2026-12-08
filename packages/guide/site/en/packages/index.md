# Packages

plgg is split into packages; install only what you need. Every package is built on `plgg`'s types and functions, so `Result` and `Option` pass between them as they are.

```plgg-flow
node Plgg at -272 0 label "plgg"
node Tools at -144 -120 label "Tools"
node View at -144 -40 label "UI"
node Sql at -144 40 label "DB"
node Ai at -144 120 label "AI"
node Ir at -16 -120 label "IR"
node Http at -16 0 label "HTTP"
node Matic at 128 -80 label "plggmatic"
node Docs at 272 40 label "Docs"
Plgg -> Tools
Plgg -> View
Plgg -> Sql
Plgg -> Ai
Tools -> Ir
Ir -> Matic
View -> Matic
View -> Http
Sql -> Http
Matic -> Docs
Http -> Docs
Ai -> Docs
```

The figure shows the dependency layers. An arrow means its head is built on its tail, and `plgg` on the left is the base. The boxes name the groups; the table below lists the packages in each. Packages further along the arrows depend on more of the family, so install only the layers you need.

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
| [plgg-kit](/packages/plgg-kit/) | Structured LLM output (OpenAI, Anthropic, Google) and Realtime API ephemeral keys |
| [plgg-mcp](/packages/plgg-mcp/) | MCP servers |
| [plgg-foundry](/packages/plgg-foundry/) | LLM execution plans and their execution |
| [plgg-token-metering](/packages/plgg-token-metering/) | LLM token counts and cost |
| [plgg-ir-syntax](/packages/plgg-ir-syntax/) | S-expression syntax trees with source ranges and canonical printing |
| [plgg-ir-language](/packages/plgg-ir-language/) | Framework for statically checked small languages (dialects) |
| [plgg-ir-diagram](/packages/plgg-ir-diagram/) | Text diagrams with checked references and port types |
| [plgg-ir-manifest](/packages/plgg-ir-manifest/) | Domain Manifest dialect for entities, aggregates, views, and actions |
| [plgg-ir-thesis](/packages/plgg-ir-thesis/) | Dialect and model checker for argumentation structures |
| [plgg-ir-thesis-proof](/packages/plgg-ir-thesis-proof/) | Worked formal-proof examples built on `plgg-ir-thesis` |

