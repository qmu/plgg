#!/bin/sh
exec node "$(dirname "$0")/../bin/plgg-cms.mjs" mcp-release "$@"
