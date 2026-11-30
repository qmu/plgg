#!/bin/sh -eu
repo_root=$(git rev-parse --show-toplevel)
package=${1:-plgg}
case "$package" in
  ''|*[!a-zA-Z0-9_-]*) echo "Invalid package name" >&2; exit 2 ;;
esac
cd "$repo_root/packages/$package"
echo "=== Running 'npm run tsc' in packages/$package ==="
exec npm run tsc
