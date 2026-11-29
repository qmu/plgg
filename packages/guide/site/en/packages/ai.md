# AI

| Package | Role |
| --- | --- |
| `plgg-mcp` | Builds MCP (Model Context Protocol) servers: typed tool registration, JSON-RPC 2.0 framing and a stdio server. |
| `plgg-foundry` | Has an LLM compose an execution plan from operations you provide, then runs it. |
| `plgg-token-metering` | Counts LLM tokens and estimates cost, independent of any SDK. |

## plgg-mcp

Register a tool's name, description, input caster and handler, and you have an MCP server that answers `initialize`, `tools/list` and `tools/call`. Tool input is validated by its caster before the handler sees it. Transport (stdio and others) is separate from the tools, so the same tools work over a different transport.

plgg-mcp stores nothing itself. Which tools exist is up to you.

## plgg-foundry

Instead of having an LLM write code, plgg-foundry has it produce an execution plan (an *Alignment*) as structured output, built only from a set of operations you define (a *Foundry*), and then runs the plan. The LLM can only choose operations you provided. It uses OpenAI structured outputs, so an API key is required.

## plgg-token-metering

Counts the input tokens an LLM API will bill for, without the provider's tokenizer library, and prices them. Where a provider publishes its vocabulary, the count is exact; where it does not, the result is an estimate with its measured error band. Its only runtime dependency is `plgg`. The accuracy measurements are in the [README](https://github.com/qmu/plgg/tree/main/packages/plgg-token-metering).

## Next

- [All packages](/packages/)
