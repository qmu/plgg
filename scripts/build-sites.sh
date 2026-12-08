#!/bin/sh -eu
REPO_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd) && cd "$REPO_ROOT"

# Build every library dist (plus plgg-flow-example and plggmatic-example app
# bundles) in canonical dependency order, then build all documentation sites:
#   1. plgg          (packages/guide/dist, including /en/ and /plggmatic-reference/)
#   2. plggpress     (packages/plggpress/dist-site, including /en/)
#   3. plggmatic     (packages/plggmatic-example/dist-site, including /en/ and demos)
#   4. plgg-flow     (packages/plgg-flow-example/dist, built by scripts/build.sh)

./scripts/build.sh

echo "=== Building plgg site (packages/guide/dist) ==="
(cd "$REPO_ROOT/packages/guide" && npm run build)

echo "=== Building plggpress site (packages/plggpress/dist-site) ==="
(cd "$REPO_ROOT/packages/plggpress" && npm run build:site)

echo "=== Building plggmatic site (packages/plggmatic-example/dist-site) ==="
(cd "$REPO_ROOT/packages/plggmatic-example" && npm run build:site)

echo "=== All sites built successfully ==="
