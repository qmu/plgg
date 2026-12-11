#!/bin/sh -eu
REPO_ROOT=$(git rev-parse --show-toplevel) && cd $REPO_ROOT

echo "=== Running 'npm run test' in packages/plggstrap-example ==="
cd $REPO_ROOT/packages/plggstrap-example && npm run test
echo "\n=== All shell scripts have been executed successfully ==="
